-- Platform sign-in only. This table cannot grant an order, an approval or a customer identity.
CREATE TABLE public.pv_staff_platform (
  id uuid PRIMARY KEY,
  tenant uuid NOT NULL, client_id uuid NOT NULL, principal uuid NOT NULL,
  email text NOT NULL, role_code text NOT NULL CHECK (role_code='M01'),
  created timestamptz NOT NULL DEFAULT clock_timestamp(), revoked_at timestamptz
);
CREATE UNIQUE INDEX pv_staff_one_platform ON public.pv_staff_platform(tenant,client_id,principal)
  WHERE revoked_at IS NULL;
CREATE VIEW public.pv_staff_current AS
  SELECT tenant,client_id,principal,email,role_code
  FROM public.pv_staff_platform WHERE revoked_at IS NULL AND role_code='M01';
REVOKE ALL ON public.pv_staff_platform,public.pv_staff_current FROM PUBLIC,web_app;
GRANT SELECT ON public.pv_staff_current TO web_app;
