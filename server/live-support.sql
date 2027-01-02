-- Install once after staff-directory.sql. A chat is ephemeral, never a portal or CES event.
-- UNLOGGED data is local to the primary and can be lost after a restart or failover.
-- Run SELECT public.pv_support_purge() every minute via /api/support-cleanup for cleanup during
-- periods without requests. Every chat operation also purges before granting access.
CREATE VIEW public.pv_support_m01 AS
  SELECT u.digest, u.tenant, u.client_id
    FROM public.pv_portal_sessions u
    JOIN public.pv_staff_live p USING (tenant,client_id,principal)
   WHERE p.role_code='M01' AND u.expires>clock_timestamp();

CREATE UNLOGGED TABLE public.pv_support_desks (
  session_key text PRIMARY KEY REFERENCES public.pv_portal_sessions(digest) ON DELETE CASCADE,
  available boolean NOT NULL,
  expires timestamptz NOT NULL
);

CREATE UNLOGGED TABLE public.pv_support_rooms (
  id uuid PRIMARY KEY,
  tenant uuid NOT NULL, client_id uuid NOT NULL,
  visitor_key text NOT NULL CHECK (visitor_key ~ '^[0-9a-f]{64}$'),
  agent_key text REFERENCES public.pv_support_desks(session_key) ON DELETE CASCADE,
  created timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires timestamptz NOT NULL DEFAULT clock_timestamp()+interval '15 minutes',
  messages jsonb NOT NULL CHECK (jsonb_typeof(messages)='array' AND jsonb_array_length(messages) BETWEEN 1 AND 100)
);

CREATE FUNCTION public.pv_support_purge() RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
  DELETE FROM public.pv_support_desks d
    WHERE d.expires<=clock_timestamp()
       OR NOT EXISTS (SELECT FROM public.pv_support_m01 m WHERE m.digest=d.session_key);
  DELETE FROM public.pv_support_rooms WHERE expires<=clock_timestamp();
$$;

REVOKE ALL ON public.pv_support_m01,public.pv_support_desks,public.pv_support_rooms FROM PUBLIC,web_app;
REVOKE ALL ON FUNCTION public.pv_support_purge() FROM PUBLIC,web_app;
GRANT SELECT ON public.pv_support_m01 TO web_app;
GRANT SELECT,INSERT,DELETE ON public.pv_support_desks,public.pv_support_rooms TO web_app;
GRANT UPDATE(available,expires) ON public.pv_support_desks TO web_app;
GRANT UPDATE(agent_key,expires,messages) ON public.pv_support_rooms TO web_app;
GRANT EXECUTE ON FUNCTION public.pv_support_purge() TO web_app;
