-- DEFERRED: PostgreSQL 18, after separate approval on a disposable database.
-- Read-only catalog assertions; does not require an application role.
DO $check$
BEGIN
  IF (SELECT count(*) FROM pg_tables WHERE schemaname = 'public'
      AND tablename IN ('profiles','products','analytics_events','inventory_movements',
      'inventory_receipts','sales','sale_items','payments','sale_expenses',
      'sale_locations','public_map_locations')) <> 11 THEN
    RAISE EXCEPTION 'Missing application tables';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity) THEN
    RAISE EXCEPTION 'RLS missing';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace,
      LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      WHERE n.nspname = 'public' AND a.grantee = 0 AND a.privilege_type = 'EXECUTE') THEN
    RAISE EXCEPTION 'PUBLIC routine execution remains';
  END IF;
END
$check$;
