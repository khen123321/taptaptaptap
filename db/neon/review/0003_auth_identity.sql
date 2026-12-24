-- PROPOSED ONLY. Requires 0002 and separately provisioned signing key.
DO $check$
BEGIN
  IF current_user <> 'neondb_owner' THEN RAISE EXCEPTION 'Trusted owner required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM ttt_identity.signing_key WHERE singleton) THEN
    RAISE EXCEPTION 'Provision identity signing key before activation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace
                 WHERE e.extname='pgcrypto' AND n.nspname='public') THEN
    RAISE EXCEPTION 'Expected pgcrypto in public';
  END IF;
END;
$check$;

CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off AS $fn$
DECLARE
  payload text := current_setting('ttt.identity_payload', true);
  mac text := current_setting('ttt.identity_mac', true);
  key text;
  claims jsonb;
  subject uuid;
  expiry bigint;
  profile_user uuid;
BEGIN
  IF payload IS NULL OR mac IS NULL OR length(payload) > 1024
     OR mac !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
  SELECT secret INTO STRICT key FROM ttt_identity.signing_key WHERE singleton;
  IF encode(public.hmac(convert_to(payload, 'UTF8'), convert_to(key, 'UTF8'), 'sha256'), 'hex')
     IS DISTINCT FROM mac THEN RETURN NULL; END IF;
  -- Catch only malformed input conversions. Missing tables, permissions,
  -- missing key and other operational failures must surface.
  BEGIN
    claims := payload::jsonb;
    IF jsonb_typeof(claims) IS DISTINCT FROM 'object'
       OR coalesce(claims->>'sub', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       OR coalesce(claims->>'exp', '') !~ '^[0-9]{1,12}$'
       OR coalesce(claims->>'xid', '') !~ '^[0-9]{1,20}$' THEN RETURN NULL; END IF;
    subject := (claims->>'sub')::uuid;
    expiry := (claims->>'exp')::bigint;
  EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
    RETURN NULL;
  END;
  IF claims->>'xid' IS DISTINCT FROM txid_current()::text
     OR expiry <= extract(epoch FROM statement_timestamp()) THEN RETURN NULL; END IF;
  SELECT user_id INTO profile_user FROM public.profiles WHERE neon_subject = subject;
  RETURN profile_user;
END;
$fn$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $fn$ SELECT CASE WHEN auth.uid() IS NULL THEN 'unconfigured' ELSE 'authenticated' END $fn$;
ALTER FUNCTION auth.uid() OWNER TO neondb_owner;
ALTER FUNCTION auth.role() OWNER TO neondb_owner;
REVOKE ALL ON FUNCTION auth.uid(), auth.role() FROM PUBLIC;
GRANT USAGE ON SCHEMA auth TO taptaptap_app;
GRANT EXECUTE ON FUNCTION auth.uid(), auth.role() TO taptaptap_app;
CREATE POLICY neon_profile_self ON public.profiles FOR SELECT TO taptaptap_app
  USING (user_id = auth.uid());
GRANT SELECT (id, user_id, neon_subject, email, role) ON public.profiles TO taptaptap_app;
GRANT EXECUTE ON FUNCTION
  public.adjust_product_inventory(uuid,integer,text,text,text,uuid,text,numeric,text,numeric,date,boolean),
  public.record_quick_physical_sale(uuid,text,integer,numeric,text,text,text,uuid,text,text,timestamptz,jsonb,jsonb),
  public.complete_pending_quick_sale(uuid,uuid,text,timestamptz),
  public.cancel_quick_sale(uuid,text,uuid,text),
  public.soft_delete_quick_sale(uuid,text,uuid,text),
  public.update_quick_sale(uuid,uuid,text,integer,numeric,text,text,text,uuid,text,timestamptz,jsonb,jsonb)
TO taptaptap_app;
DO $check$
DECLARE f regprocedure; funcs regprocedure[] := ARRAY[
  'auth.uid()'::regprocedure, 'auth.role()'::regprocedure,
  'public.adjust_product_inventory(uuid,integer,text,text,text,uuid,text,numeric,text,numeric,date,boolean)'::regprocedure,
  'public.record_quick_physical_sale(uuid,text,integer,numeric,text,text,text,uuid,text,text,timestamptz,jsonb,jsonb)'::regprocedure,
  'public.complete_pending_quick_sale(uuid,uuid,text,timestamptz)'::regprocedure,
  'public.cancel_quick_sale(uuid,text,uuid,text)'::regprocedure,
  'public.soft_delete_quick_sale(uuid,text,uuid,text)'::regprocedure,
  'public.update_quick_sale(uuid,uuid,text,integer,numeric,text,text,text,uuid,text,timestamptz,jsonb,jsonb)'::regprocedure
];
BEGIN
  FOREACH f IN ARRAY funcs LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=f AND proowner='neondb_owner'::regrole)
       OR NOT has_function_privilege('taptaptap_app', f, 'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected function owner or permission: %', f;
    END IF;
  END LOOP;
  IF has_table_privilege('taptaptap_app', 'ttt_identity.signing_key', 'SELECT')
     OR has_function_privilege('taptaptap_app', 'public.reset_all_sales_data(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected runtime privilege';
  END IF;
END;
$check$;
