-- PROPOSED ONLY. Run as neondb_owner after separate approval.
DO $check$
BEGIN
  IF current_user <> 'neondb_owner' THEN
    RAISE EXCEPTION 'Trusted migration owner required';
  END IF;
END;
$check$;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;
DO $check$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace
                 WHERE e.extname='pgcrypto' AND n.nspname='public') THEN
    RAISE EXCEPTION 'pgcrypto must be installed in public; review extension placement';
  END IF;
END;
$check$;
CREATE SCHEMA ttt_identity AUTHORIZATION neondb_owner;
REVOKE ALL ON SCHEMA ttt_identity FROM PUBLIC, taptaptap_app;
CREATE TABLE ttt_identity.signing_key (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  secret text NOT NULL CHECK (length(secret) = 64 AND secret ~ '^[0-9a-f]{64}$')
);
REVOKE ALL ON ttt_identity.signing_key FROM PUBLIC, taptaptap_app;
ALTER TABLE public.profiles ADD COLUMN neon_subject uuid UNIQUE;
-- No key or identity is inserted. Provision separately before 0003.
