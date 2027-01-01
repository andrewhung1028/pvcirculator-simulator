-- Additive upgrade after staff-access.sql. Platform bootstrap grants remain workstation-only.
CREATE TABLE public.pv_staff_directory (
 tenant uuid NOT NULL, client_id uuid NOT NULL, principal uuid NOT NULL,
 email text NOT NULL, revision integer NOT NULL CHECK(revision>0),
 state text NOT NULL CHECK (state IN ('active','suspended','revoked','waiting')),
 assignment jsonb NOT NULL, pending jsonb, requester uuid,
 grant_id uuid UNIQUE REFERENCES public.pv_portal_staff,
 PRIMARY KEY(tenant,client_id,principal), UNIQUE(tenant,client_id,email),
 CHECK ((pending IS NULL)=(requester IS NULL))
);
CREATE TABLE public.pv_staff_audit (
 tenant uuid NOT NULL, client_id uuid NOT NULL, principal uuid NOT NULL,
 revision integer NOT NULL, actor uuid NOT NULL, operation text NOT NULL,
 recorded timestamptz NOT NULL DEFAULT clock_timestamp(), snapshot jsonb NOT NULL,
 PRIMARY KEY(tenant,client_id,principal,revision)
);
CREATE VIEW public.pv_staff_live AS
 SELECT tenant,client_id,principal,email,role_code,NULL::jsonb AS assignment
 FROM public.pv_staff_current
 UNION ALL
 SELECT tenant,client_id,principal,email,assignment->>'role',assignment
 FROM public.pv_staff_directory
 WHERE state='active' AND clock_timestamp() >= (assignment->>'start')::date::timestamp AT TIME ZONE 'Asia/Taipei'
 AND clock_timestamp() < ((assignment->>'end')::date+1)::timestamp AT TIME ZONE 'Asia/Taipei';
-- Use the same handover evidence as the customer role transition. Hold on withdrawal.
CREATE VIEW public.pv_staff_scopes AS
 SELECT s.id,o.organization,o.site,o.order_ref,o.equipment,s.audience,
 CASE WHEN h.edition IS NULL THEN '0'
  WHEN h.display IS NOT NULL AND src.facts->>'switched'='true'
    AND length(trim(src.facts->>'sat'))>0 AND length(trim(src.facts->>'s035'))>0
    AND length(trim(src.facts->>'ms04'))>0 AND length(trim(src.facts->>'p21'))>0
    AND length(trim(src.facts->>'g08'))>0 THEN '1' ELSE 'hold' END AS phase
 FROM public.pv_portal_scopes s JOIN public.pv_portal_orders o ON s.machine=o.id
 LEFT JOIN LATERAL (SELECT edition,display,source FROM public.pv_portal_public
  WHERE scope=s.id AND kind='CS06' ORDER BY revision DESC LIMIT 1) h ON true
 LEFT JOIN public.pv_portal_sources src ON src.id=h.source AND src.scope=s.id AND src.kind='CS06' AND NOT src.revoked
 WHERE NOT s.disabled;
CREATE VIEW public.pv_staff_grants AS
 SELECT g.*,d.client_id,d.assignment
 FROM public.pv_portal_staff g
 LEFT JOIN public.pv_staff_directory d ON d.grant_id=g.id
 JOIN public.pv_staff_scopes s ON s.id=g.scope
 WHERE NOT g.revoked AND g.expires>clock_timestamp() AND
 (d.principal IS NULL OR (d.state='active' AND d.assignment->>'phase'=s.phase
 AND d.assignment->>'scope'=g.scope::text AND d.principal=g.principal AND d.tenant=g.tenant
 AND clock_timestamp()>=(d.assignment->>'start')::date::timestamp AT TIME ZONE 'Asia/Taipei'
 AND (d.assignment->>'company',d.assignment->>'site',d.assignment->>'order',d.assignment->>'equipment',d.assignment->>'audience')
  =(s.organization,s.site,s.order_ref,s.equipment,s.audience)));
REVOKE ALL ON public.pv_staff_directory,public.pv_staff_audit,public.pv_staff_live,public.pv_staff_scopes,public.pv_staff_grants FROM PUBLIC,web_app;
GRANT SELECT ON public.pv_staff_directory,public.pv_staff_live,public.pv_staff_scopes,public.pv_staff_grants TO web_app;

-- All web changes use the identity from the current employee session. No direct table writes.
CREATE FUNCTION public.pv_staff_apply(p_key text,p_tenant uuid,p_client uuid,p_target uuid,
 p_revision int,p_op text,p_data jsonb) RETURNS int
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE
 a public.pv_staff_live%ROWTYPE;
 oldrow public.pv_staff_directory%ROWTYPE;
 d public.pv_staff_directory%ROWTYPE;
 v jsonb;
 g uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(73284601);
 SELECT f.* INTO STRICT a FROM public.pv_staff_live f JOIN public.pv_portal_sessions u
  USING(tenant,client_id,principal) WHERE u.digest=p_key AND u.tenant=p_tenant AND u.client_id=p_client
  AND u.expires>clock_timestamp();
 IF a.principal=p_target OR EXISTS(SELECT FROM public.pv_staff_current
   WHERE tenant=p_tenant AND client_id=p_client AND principal=p_target) THEN RAISE EXCEPTION 'protected'; END IF;
 SELECT * INTO oldrow FROM public.pv_staff_directory WHERE (tenant,client_id,principal)=(p_tenant,p_client,p_target);
 IF coalesce(oldrow.revision,0)<>p_revision THEN RAISE EXCEPTION 'stale'; END IF;
 d:=oldrow;
 d.tenant:=p_tenant; d.client_id:=p_client; d.principal:=p_target; d.revision:=p_revision+1;
 IF p_op='assign' THEN
   IF d.pending IS NOT NULL THEN RAISE EXCEPTION 'in review'; END IF;
   d.email:=p_data->>'mail';
   IF p_data->>'role'='M01' THEN
     d.requester:=a.principal; d.pending:=p_data;
     IF p_revision=0 THEN d.state:='waiting'; d.assignment:='{}'; END IF;
   ELSE d.assignment:=p_data; d.state:='active';
   END IF;
 ELSIF p_op IN ('approve','withdraw') AND d.pending IS NOT NULL AND a.role_code='M01' THEN
   IF p_op='approve' THEN
     IF d.requester=a.principal THEN RAISE EXCEPTION 'recusal'; END IF;
     d.assignment:=d.pending; d.state:='active';
   ELSIF d.state='waiting' THEN d.state:='revoked';d.assignment:=d.pending; END IF;
   d.requester:=NULL; d.pending:=NULL;
 ELSIF p_op IN ('suspend','revoke') AND p_revision>0 THEN
   d.state:=CASE WHEN p_op='suspend' THEN 'suspended' ELSE 'revoked' END;
   d.requester:=NULL; d.pending:=NULL;
 ELSE RAISE EXCEPTION 'invalid operation'; END IF;
 IF a.role_code<>'M01' THEN
   IF a.assignment->>'delegate' IS DISTINCT FROM 'true' OR d.pending IS NOT NULL OR oldrow.pending IS NOT NULL
     THEN RAISE EXCEPTION 'restricted'; END IF;
   FOREACH v IN ARRAY ARRAY[oldrow.assignment,d.assignment] LOOP
    IF v IS NOT NULL AND (v->>'dept' IS DISTINCT FROM a.assignment->>'team'
      OR v->>'role'='M01' OR v->>'delegate'='true' OR coalesce(v->>'scope','')<>''
      OR v->>'level' IS DISTINCT FROM '' OR jsonb_array_length(v->'extra')>0)
     THEN RAISE EXCEPTION 'outside department'; END IF;
   END LOOP;
 END IF;
 IF (p_op='assign' AND d.pending IS NULL) OR p_op IN ('approve','suspend','revoke') THEN
   UPDATE public.pv_portal_staff SET revoked=true WHERE id=oldrow.grant_id;
   d.grant_id:=NULL;
   DELETE FROM public.pv_portal_sessions WHERE tenant=p_tenant AND client_id=p_client AND principal=p_target;
   IF d.state='active' AND nullif(d.assignment->>'scope','') IS NOT NULL THEN
    g:=gen_random_uuid();
    INSERT INTO public.pv_portal_staff(id,tenant,principal,scope,roles,rights,expires)
    VALUES(g,p_tenant,p_target,(d.assignment->>'scope')::uuid,ARRAY[d.assignment->>'role'],
     CASE WHEN (d.assignment->'actions') @> '[55,57]'::jsonb THEN ARRAY['report'] ELSE ARRAY[]::text[] END,
     ((d.assignment->>'end')::date+1)::timestamp AT TIME ZONE 'Asia/Taipei');
    d.grant_id:=g;
   END IF;
 END IF;
 INSERT INTO public.pv_staff_directory SELECT d.*
 ON CONFLICT(tenant,client_id,principal) DO UPDATE SET revision=d.revision,state=d.state,
 assignment=d.assignment,pending=d.pending,requester=d.requester,grant_id=d.grant_id,email=d.email;
 INSERT INTO public.pv_staff_audit(tenant,client_id,principal,revision,actor,operation,snapshot)
 VALUES(p_tenant,p_client,p_target,d.revision,a.principal,p_op,to_jsonb(d));
 RETURN d.revision;
END $$;
REVOKE ALL ON FUNCTION public.pv_staff_apply(text,uuid,uuid,uuid,int,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pv_staff_apply(text,uuid,uuid,uuid,int,text,jsonb) TO web_app;
