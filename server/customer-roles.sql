-- Additive migration. Trusted identity and audience records are provisioned offline.
CREATE TABLE public.pv_role_org (
  id uuid PRIMARY KEY, label text NOT NULL, owner_id uuid NOT NULL REFERENCES public.pv_ces_customers
);
CREATE TABLE public.pv_role_scope (
  scope uuid PRIMARY KEY REFERENCES public.pv_portal_scopes,
  org uuid NOT NULL REFERENCES public.pv_role_org
);
CREATE TABLE public.pv_role_identity (
  reader uuid PRIMARY KEY REFERENCES public.pv_portal_readers,
  email text NOT NULL, authority text NOT NULL
);
CREATE TABLE public.pv_role_event (
  reader uuid NOT NULL REFERENCES public.pv_role_identity,
  revision integer NOT NULL CHECK (revision > 0),
  actor uuid NOT NULL REFERENCES public.pv_role_identity,
  operation text NOT NULL, assignment jsonb NOT NULL,
  recorded timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (reader,revision)
);
-- An account needs both a current site approval and a live assignment. No fallback on re-enrolment.
CREATE VIEW public.pv_role_current AS
SELECT r.id AS reader,r.scope,r.customer,r.expires,i.email,t.org,o.owner_id=r.customer AS owner,
  coalesce(e.revision,0) AS revision, e.assignment,
  CASE WHEN o.owner_id=r.customer THEN 'active'
    WHEN e.assignment->>'until' IS NOT NULL AND (e.assignment->>'until')::timestamptz <= clock_timestamp() THEN 'expired'
    ELSE coalesce(e.assignment->>'state','eligible') END AS status,
  CASE WHEN handoff.edition IS NULL THEN 'pre'
    WHEN handoff.display IS NOT NULL AND src.id IS NOT NULL AND src.facts->>'switched'='true'
    AND length(trim(src.facts->>'sat'))>0 AND length(trim(src.facts->>'s035'))>0
    AND length(trim(src.facts->>'ms04'))>0 AND length(trim(src.facts->>'p21'))>0
    AND length(trim(src.facts->>'g08'))>0 THEN 'post' ELSE 'hold' END AS phase
FROM public.pv_portal_readers r JOIN public.pv_role_identity i ON i.reader=r.id
JOIN public.pv_role_scope t ON t.scope=r.scope JOIN public.pv_role_org o ON o.id=t.org
JOIN public.pv_portal_scopes s ON s.id=r.scope AND NOT s.disabled
JOIN public.pv_portal_orders machine ON machine.id=s.machine AND machine.organization=o.label
LEFT JOIN LATERAL (SELECT revision,assignment FROM public.pv_role_event WHERE reader=r.id ORDER BY revision DESC LIMIT 1) e ON true
LEFT JOIN LATERAL (SELECT edition,source,display FROM public.pv_portal_public
  WHERE scope=r.scope AND kind='CS06' ORDER BY revision DESC LIMIT 1) handoff ON true
LEFT JOIN public.pv_portal_sources src ON src.id=handoff.source AND src.scope=r.scope AND src.kind='CS06' AND NOT src.revoked
WHERE NOT r.revoked AND r.expires>clock_timestamp();
REVOKE ALL ON public.pv_role_org,public.pv_role_scope,public.pv_role_identity,public.pv_role_event,public.pv_role_current FROM PUBLIC,web_app;
GRANT SELECT ON public.pv_role_current,public.pv_role_scope TO web_app;
GRANT SELECT,INSERT ON public.pv_role_event TO web_app;
CREATE VIEW public.pv_role_active AS SELECT * FROM public.pv_role_current
WHERE status='active' AND phase<>'hold' AND (owner OR assignment->>'admin'='true'
 OR jsonb_array_length(assignment->phase->'roles')>0);
REVOKE ALL ON public.pv_role_active FROM PUBLIC,web_app;
GRANT SELECT ON public.pv_role_active TO web_app;
