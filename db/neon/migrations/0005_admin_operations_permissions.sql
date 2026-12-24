-- Requires 0004_product_catalog_permissions. Apply as the trusted owner only.
-- No data changes, stock edits, reset, identity administration or helper grants.
DO $check$
DECLARE f regprocedure;
BEGIN
  IF current_user <> 'neondb_owner' THEN RAISE EXCEPTION 'Trusted owner required'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='taptaptap_app'
    AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb))
    OR pg_has_role('taptaptap_app','neondb_owner','MEMBER') THEN
    RAISE EXCEPTION 'Runtime role must not bypass RLS or inherit owner';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname IN
      ('profiles','products','public_map_locations','sales','sale_items','payments',
       'sale_expenses','inventory_movements','analytics_events')
      AND NOT c.relrowsecurity
  ) THEN RAISE EXCEPTION 'Required RLS is disabled'; END IF;
  FOREACH f IN ARRAY ARRAY[
    'public.adjust_product_inventory(uuid,integer,text,text,text,uuid,text,numeric,text,numeric,date,boolean)'::regprocedure,
    'public.record_quick_physical_sale(uuid,text,integer,numeric,text,text,text,uuid,text,text,timestamptz,jsonb,jsonb)'::regprocedure,
    'public.complete_pending_quick_sale(uuid,uuid,text,timestamptz)'::regprocedure,
    'public.cancel_quick_sale(uuid,text,uuid,text)'::regprocedure,
    'public.soft_delete_quick_sale(uuid,text,uuid,text)'::regprocedure,
    'public.update_quick_sale(uuid,uuid,text,integer,numeric,text,text,text,uuid,text,timestamptz,jsonb,jsonb)'::regprocedure
  ] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=f AND prosecdef
      AND proowner='neondb_owner'::regrole AND prosrc ILIKE '%auth.uid()%'
      AND prosrc ILIKE '%admin%') THEN
      RAISE EXCEPTION 'Review routine ownership and identity checks: %', f;
    END IF;
  END LOOP;
END;
$check$;

-- The sales history join reads the handler's email. No profile writes.
CREATE POLICY neon_admin_profile_read ON public.profiles FOR SELECT TO taptaptap_app
  USING (public.is_admin());

CREATE POLICY neon_admin_sales_read ON public.sales FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_items_read ON public.sale_items FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_payments_read ON public.payments FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_expenses_read ON public.sale_expenses FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_movements_read ON public.inventory_movements FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_analytics_read ON public.analytics_events FOR SELECT TO taptaptap_app USING (public.is_admin());
GRANT SELECT ON public.sales, public.sale_items, public.payments, public.sale_expenses,
  public.inventory_movements, public.analytics_events TO taptaptap_app;

-- Public event ingestion only. No anonymous analytics reads.
CREATE POLICY neon_analytics_insert ON public.analytics_events FOR INSERT TO taptaptap_app
  WITH CHECK (char_length(session_id) BETWEEN 8 AND 128);
GRANT INSERT (session_id, event_name, page_path, product_id, metadata, referrer)
  ON public.analytics_events TO taptaptap_app;

-- Admin map editor only. Public snapshot remains independent and unchanged.
CREATE POLICY neon_admin_map ON public.public_map_locations TO taptaptap_app
  USING (public.is_admin()) WITH CHECK (public.is_admin());
GRANT SELECT, DELETE ON public.public_map_locations TO taptaptap_app;
GRANT INSERT (city_name, province_name, region_name, city_latitude, city_longitude,
  city_provider_id, display_count, is_visible, notes, created_by_profile_id)
  ON public.public_map_locations TO taptaptap_app;
GRANT UPDATE (city_name, province_name, region_name, city_latitude, city_longitude,
  city_provider_id, display_count, is_visible, notes)
  ON public.public_map_locations TO taptaptap_app;

-- Reaffirm only the six public entry points reviewed in 0003. Their
-- SECURITY DEFINER bodies must continue to verify auth.uid() and admin role.
GRANT EXECUTE ON FUNCTION
  public.adjust_product_inventory(uuid,integer,text,text,text,uuid,text,numeric,text,numeric,date,boolean),
  public.record_quick_physical_sale(uuid,text,integer,numeric,text,text,text,uuid,text,text,timestamptz,jsonb,jsonb),
  public.complete_pending_quick_sale(uuid,uuid,text,timestamptz),
  public.cancel_quick_sale(uuid,text,uuid,text),
  public.soft_delete_quick_sale(uuid,text,uuid,text),
  public.update_quick_sale(uuid,uuid,text,integer,numeric,text,text,text,uuid,text,timestamptz,jsonb,jsonb)
  TO taptaptap_app;

-- Admin product images only; public view contains only public image assets.
CREATE TABLE public.product_image_assets (
  object_key text PRIMARY KEY CHECK (object_key ~ '^[a-zA-Z0-9_-]+/[0-9a-f-]{36}[.](png|jpg|webp)$'),
  content_type text NOT NULL CHECK (content_type IN ('image/png','image/jpeg','image/webp')),
  image_bytes bytea NOT NULL CHECK (octet_length(image_bytes) BETWEEN 1 AND 5242880),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.product_image_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY neon_admin_image_insert ON public.product_image_assets FOR INSERT TO taptaptap_app
  WITH CHECK (public.is_admin());
GRANT INSERT (object_key, content_type, image_bytes) ON public.product_image_assets TO taptaptap_app;
CREATE VIEW public.product_image_display WITH (security_barrier = true) AS
  SELECT object_key, content_type, image_bytes FROM public.product_image_assets;
REVOKE ALL ON public.product_image_display FROM PUBLIC;
GRANT SELECT ON public.product_image_display TO taptaptap_app;

-- Only the six reviewed, identity-checking transactional operations.
-- No direct writes to stock, sales, payments, expenses or ledger.
GRANT EXECUTE ON FUNCTION
  public.adjust_product_inventory(uuid,integer,text,text,text,uuid,text,numeric,text,numeric,date,boolean),
  public.record_quick_physical_sale(uuid,text,integer,numeric,text,text,text,uuid,text,text,timestamptz,jsonb,jsonb),
  public.complete_pending_quick_sale(uuid,uuid,text,timestamptz),
  public.cancel_quick_sale(uuid,text,uuid,text),
  public.soft_delete_quick_sale(uuid,text,uuid,text),
  public.update_quick_sale(uuid,uuid,text,integer,numeric,text,text,text,uuid,text,timestamptz,jsonb,jsonb)
  TO taptaptap_app;

DO $verify$
BEGIN
  IF has_table_privilege('taptaptap_app','ttt_identity.signing_key','SELECT')
    OR has_table_privilege('taptaptap_app','public.sales','INSERT')
    OR has_column_privilege('taptaptap_app','public.products','current_stock','UPDATE')
    OR has_function_privilege('taptaptap_app','public.reset_all_sales_data(uuid)','EXECUTE')
    OR has_function_privilege('taptaptap_app','public.restore_sale_inventory(uuid,text,text,text,uuid,text)','EXECUTE')
  THEN RAISE EXCEPTION 'Unexpected runtime privilege; review existing grants'; END IF;
END;
$verify$;
