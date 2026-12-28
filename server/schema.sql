-- Apply with the schema owner. Permissions for the runtime role are managed separately.
CREATE TABLE IF NOT EXISTS public.pv_ces_access (
  id uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('lead', 'visit', 'mou')),
  token_hash text NOT NULL UNIQUE,
  company text NOT NULL,
  email text NOT NULL,
  name text NOT NULL DEFAULT '',
  -- Local wall time in California. A preference is never a confirmed reservation.
  day text NOT NULL DEFAULT '',
  time_pref text NOT NULL DEFAULT '',
  models jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(models) = 'array'),
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  created timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 days',
  issued_by text,
  revoked_by text,
  updated_by text,
  CHECK ((kind = 'mou') = (issued_by IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS pv_ces_access_created ON public.pv_ces_access (created DESC, id);

CREATE TABLE IF NOT EXISTS public.pv_ces_questions (
  id uuid PRIMARY KEY,
  access_id uuid NOT NULL REFERENCES public.pv_ces_access(id) ON DELETE CASCADE,
  station smallint NOT NULL CHECK (station BETWEEN 1 AND 7),
  question text NOT NULL,
  answer text NOT NULL DEFAULT '',
  answered_by text,
  created timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pv_ces_questions_access ON public.pv_ces_questions (access_id, created DESC);

CREATE TABLE IF NOT EXISTS public.pv_ces_rooms (
  code_hash text PRIMARY KEY,
  host text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '20 minutes',
  state jsonb
);

CREATE INDEX IF NOT EXISTS pv_ces_rooms_expiry ON public.pv_ces_rooms (expires_at);

-- Updates are append-only. Sales publishes a dated entry for an observed milestone.
CREATE TABLE IF NOT EXISTS public.pv_ces_updates (
  id uuid PRIMARY KEY,
  step smallint NOT NULL CHECK (step BETWEEN 0 AND 3),
  date text NOT NULL,
  body text NOT NULL,
  media text NOT NULL DEFAULT '',
  created timestamptz NOT NULL DEFAULT now()
);
