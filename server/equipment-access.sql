-- The records administrator verifies the buyer, the equipment and the named issuer offline.
CREATE TABLE public.pv_setup_contact (
 id uuid PRIMARY KEY, scope uuid NOT NULL REFERENCES public.pv_portal_scopes,
 issuer uuid NOT NULL REFERENCES public.pv_portal_staff, org uuid NOT NULL,
 email text NOT NULL, first_owner boolean NOT NULL, authority text NOT NULL,
 equipment text NOT NULL, organization text NOT NULL, order_ref text NOT NULL, site text NOT NULL, audience text NOT NULL,
 code_hash text NOT NULL UNIQUE, valid_until timestamptz NOT NULL, access_until timestamptz NOT NULL,
 revoked boolean NOT NULL DEFAULT false, completed timestamptz,
 CHECK (valid_until<=access_until)
);
CREATE UNIQUE INDEX pv_setup_one_owner ON public.pv_setup_contact(org) WHERE first_owner AND NOT revoked;
CREATE UNIQUE INDEX pv_setup_once ON public.pv_setup_contact(scope,email) WHERE NOT revoked;
CREATE TABLE public.pv_setup_issue (
 id uuid PRIMARY KEY, contact uuid NOT NULL REFERENCES public.pv_setup_contact,
 digest text NOT NULL UNIQUE, issued timestamptz NOT NULL DEFAULT clock_timestamp(),
 sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE
);
CREATE INDEX pv_setup_latest ON public.pv_setup_issue(contact,sequence DESC);
CREATE TABLE public.pv_setup_attempt (
 challenge_hash text PRIMARY KEY REFERENCES public.pv_ces_sessions(digest) ON DELETE CASCADE,
 issue uuid NOT NULL REFERENCES public.pv_setup_issue, as_admin boolean NOT NULL
);
CREATE VIEW public.pv_setup_pending AS
 SELECT a.id,a.scope,a.issuer,a.org,a.email,a.first_owner,a.code_hash,a.valid_until,
   lower(o.equipment)||'@pvcirculator.com' AS account, i.id AS issue,i.digest,
   least(a.valid_until,i.issued+interval '24 hours') AS deadline
 FROM public.pv_setup_contact a
 JOIN public.pv_portal_staff f ON f.id=a.issuer AND f.scope=a.scope AND NOT f.revoked
 JOIN public.pv_portal_scopes s ON s.id=a.scope AND NOT s.disabled
 JOIN public.pv_portal_orders o ON o.id=s.machine
 LEFT JOIN LATERAL (SELECT * FROM public.pv_setup_issue WHERE contact=a.id ORDER BY sequence DESC LIMIT 1) i ON true
 WHERE a.completed IS NULL AND NOT a.revoked AND f.expires>clock_timestamp() AND a.valid_until>clock_timestamp()
   AND (a.organization,a.order_ref,a.site,a.equipment,a.audience)=(o.organization,o.order_ref,o.site,o.equipment,s.audience)
   AND f.roles && ARRAY['M01','M04']
   AND NOT EXISTS (SELECT FROM public.pv_role_scope t WHERE t.scope=a.scope AND t.org<>a.org)
   AND ((a.first_owner AND NOT EXISTS(SELECT FROM public.pv_role_org x WHERE x.id=a.org))
     OR (NOT a.first_owner AND EXISTS(SELECT FROM public.pv_role_org x JOIN public.pv_role_scope t ON t.org=x.id
       WHERE t.scope=a.scope AND x.id=a.org AND x.label=o.organization)));
-- This narrow operation uses the pre-approved identifiers only. No browser-supplied scope, email or roles.
CREATE FUNCTION public.pv_finish_setup(p_digest text,p_credential text,p_key bytea,p_counter bigint)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE
 a public.pv_setup_contact%ROWTYPE;
 as_lead boolean;
 reader_id uuid := gen_random_uuid();
BEGIN
 SELECT c.* INTO a FROM public.pv_setup_contact c
 JOIN public.pv_setup_issue i ON i.contact=c.id
 JOIN public.pv_setup_attempt t ON t.issue=i.id
 WHERE t.challenge_hash=p_digest;
 IF NOT FOUND THEN RETURN NULL; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(a.scope::text));
 PERFORM pg_advisory_xact_lock(hashtext('org:'||a.org::text));
 SELECT t.as_admin INTO as_lead FROM public.pv_setup_pending v
 JOIN public.pv_setup_attempt t ON t.issue=v.issue
 JOIN public.pv_ces_sessions u ON u.digest=t.challenge_hash
 WHERE v.id=a.id AND v.deadline>clock_timestamp() AND t.challenge_hash=p_digest
   AND u.enrollment=a.id AND u.expires>clock_timestamp() AND u.challenge IS NOT NULL;
 IF NOT FOUND OR (as_lead AND NOT a.first_owner) OR EXISTS
   (SELECT FROM public.pv_role_current m WHERE m.org=a.org AND m.email=a.email) THEN RETURN NULL; END IF;
 INSERT INTO public.pv_ces_customers(id,credential,public_key,counter) VALUES (a.id,p_credential,p_key,p_counter);
 IF a.first_owner THEN
   INSERT INTO public.pv_role_org(id,label,owner_id) VALUES (a.org,a.organization,a.id);
   INSERT INTO public.pv_role_scope(scope,org) VALUES (a.scope,a.org);
 END IF;
 INSERT INTO public.pv_portal_readers(id,scope,customer,expires) VALUES (reader_id,a.scope,a.id,a.access_until);
 INSERT INTO public.pv_role_identity(reader,email,authority) VALUES (reader_id,a.email,a.authority);
 IF as_lead THEN
   INSERT INTO public.pv_role_event(reader,revision,actor,operation,assignment)
     VALUES(reader_id,1,reader_id,'admin','{"state":"active","admin":true,"pre":{"roles":[]}}'::jsonb);
 END IF;
 UPDATE public.pv_setup_contact SET completed=clock_timestamp() WHERE id=a.id;
 DELETE FROM public.pv_ces_sessions WHERE enrollment=a.id;
 RETURN a.id;
END $$;
REVOKE ALL ON public.pv_setup_contact,public.pv_setup_issue,public.pv_setup_attempt,public.pv_setup_pending FROM PUBLIC,web_app;
REVOKE ALL ON FUNCTION public.pv_finish_setup(text,text,bytea,bigint) FROM PUBLIC,web_app;
GRANT SELECT ON public.pv_setup_pending TO web_app;
GRANT INSERT ON public.pv_setup_issue,public.pv_setup_attempt TO web_app;
GRANT EXECUTE ON FUNCTION public.pv_finish_setup(text,text,bytea,bigint) TO web_app;
