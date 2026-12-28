-- Snapshot of the public reference catalog, maintained separately from lead data.
CREATE TABLE public.pv_ces_panel_models (
  id text PRIMARY KEY,
  spec jsonb NOT NULL CHECK (spec->>'id' = id),
  search_text text GENERATED ALWAYS AS (lower((spec->>'manufacturer') || ' ' || (spec->>'model'))) STORED NOT NULL
);
