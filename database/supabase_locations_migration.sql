-- ============================================================================
-- A to Z Agro — Expandable Sri Lanka Towns / Localities Table (Non-Destructive)
-- Preserves all existing 18 tables and migrated profiles/products data.
-- Optional to run in Supabase SQL Editor; application also aggregates verified
-- localities directly from approved profiles without breaking if run later.
-- ============================================================================

CREATE TABLE IF NOT EXISTS location_towns (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  province TEXT NOT NULL,
  district TEXT NOT NULL,
  ds_division TEXT NOT NULL,
  town_name TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_location_towns_ds ON location_towns(district, ds_division);
CREATE UNIQUE INDEX IF NOT EXISTS idx_location_towns_unique ON location_towns(district, ds_division, lower(btrim(town_name)));

ALTER TABLE location_towns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads verified towns" ON location_towns;
CREATE POLICY "Public reads verified towns" ON location_towns FOR SELECT USING (is_verified = TRUE);

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.location_towns TO service_role;

NOTIFY pgrst, 'reload schema';
