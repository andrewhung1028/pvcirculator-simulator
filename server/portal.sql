-- Install once in a transaction. No customer or staff assignments are seeded.
CREATE TABLE public.pv_portal_orders (
 id uuid PRIMARY KEY, organization text NOT NULL, site text NOT NULL, order_ref text NOT NULL,
 equipment text UNIQUE NOT NULL, planned date, committed boolean NOT NULL DEFAULT false,
 CHECK (NOT committed OR planned IS NOT NULL)
);
CREATE TABLE public.pv_portal_scopes (
 id uuid PRIMARY KEY, machine uuid NOT NULL REFERENCES public.pv_portal_orders,
 audience text NOT NULL, disabled boolean NOT NULL DEFAULT false, UNIQUE(machine,audience)
);
CREATE TABLE public.pv_portal_staff (
 id uuid PRIMARY KEY, scope uuid NOT NULL REFERENCES public.pv_portal_scopes,
 tenant uuid NOT NULL, principal uuid NOT NULL, roles text[] NOT NULL, rights text[] NOT NULL,
 expires timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false,
 CHECK (cardinality(roles)>0 AND roles <@ ARRAY['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12']),
 CHECK (rights <@ ARRAY['report','verify','approve','publish','withdraw','MS04','MS07'])
);
CREATE UNIQUE INDEX pv_portal_employee ON public.pv_portal_staff(tenant,principal,scope) WHERE NOT revoked;
CREATE TABLE public.pv_portal_readers (
 id uuid PRIMARY KEY, scope uuid NOT NULL REFERENCES public.pv_portal_scopes,
 customer uuid NOT NULL REFERENCES public.pv_ces_customers, expires timestamptz NOT NULL,
 revoked boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX pv_portal_reader ON public.pv_portal_readers(customer,scope) WHERE NOT revoked;
-- Evidence is attested by the separate records administrator. Staff posts cannot create it.
CREATE TABLE public.pv_portal_sources (
 id uuid PRIMARY KEY, scope uuid NOT NULL REFERENCES public.pv_portal_scopes,
 kind text NOT NULL CHECK(kind IN ('CS03','CS05','CS06','MS07')), evidence text NOT NULL,
 facts jsonb NOT NULL, revoked boolean NOT NULL DEFAULT false, UNIQUE(scope,kind,evidence),
 UNIQUE(scope,id)
);
CREATE TABLE public.pv_portal_control (
 id uuid PRIMARY KEY, created timestamptz NOT NULL DEFAULT clock_timestamp(),
 operator_name text NOT NULL, operation text NOT NULL, target uuid NOT NULL, authority text NOT NULL
);
CREATE TABLE public.pv_portal_sessions (
 digest text PRIMARY KEY, expires timestamptz NOT NULL, tenant uuid NOT NULL,
 client_id uuid NOT NULL, principal uuid, challenge jsonb,
 CHECK ((challenge IS NULL) <> (principal IS NULL))
);
CREATE INDEX pv_portal_expiry ON public.pv_portal_sessions(expires);
-- Each state transition appends one immutable version per audience and outcome.
CREATE TABLE public.pv_portal_log (
 scope uuid NOT NULL REFERENCES public.pv_portal_scopes, kind text NOT NULL CHECK(kind ~ '^CS0[1-6]$'),
 revision integer NOT NULL, actor uuid NOT NULL REFERENCES public.pv_portal_staff,
 operation text NOT NULL, evidence text NOT NULL, state jsonb NOT NULL, created timestamptz NOT NULL,
 PRIMARY KEY(scope,kind,revision)
);
-- The customer query reads only this narrow projection. A withdrawal appends a tombstone.
CREATE TABLE public.pv_portal_public (
 scope uuid NOT NULL, kind text NOT NULL, revision integer NOT NULL, published timestamptz NOT NULL,
 display text, source uuid, edition integer NOT NULL CHECK (edition>0),
 UNIQUE(scope,kind,edition), PRIMARY KEY(scope,kind,revision),
 FOREIGN KEY(scope,kind,revision) REFERENCES public.pv_portal_log,
 FOREIGN KEY(scope,source) REFERENCES public.pv_portal_sources(scope,id)
);
REVOKE ALL ON public.pv_portal_orders,public.pv_portal_scopes,public.pv_portal_staff,public.pv_portal_readers,
 public.pv_portal_sources,public.pv_portal_control,public.pv_portal_sessions,public.pv_portal_log,public.pv_portal_public FROM PUBLIC,web_app;
GRANT SELECT ON public.pv_portal_orders,public.pv_portal_scopes,public.pv_portal_staff,public.pv_portal_readers,public.pv_portal_sources TO web_app;
GRANT SELECT,INSERT,DELETE ON public.pv_portal_sessions TO web_app;
GRANT SELECT,INSERT ON public.pv_portal_log,public.pv_portal_public TO web_app;
