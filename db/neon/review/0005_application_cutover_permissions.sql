-- REVIEW ONLY. Apply only after checking the deployed schema and grants.
-- No stock balance or identity management privileges are granted.
BEGIN;
DO $check$
BEGIN
  IF current_user <> 'neondb_owner' THEN RAISE EXCEPTION 'Trusted owner required'; END IF;
END;
$check$;
GRANT EXECUTE ON FUNCTION public.is_admin() TO taptaptap_app;
CREATE POLICY neon_admin_profile_read ON public.profiles FOR SELECT TO taptaptap_app
  USING (public.is_admin());

CREATE VIEW public.published_product_catalog WITH (security_barrier = true) AS
SELECT id, name, slug, short_description, description, product_type, category,
  price_single, price_bundle, bundle_savings, card_image_url, detail_image_url,
  mockup_image_url, included_features, cta_label, cta_href, status, display_order,
  created_at, bulk_enabled, bulk_tier_1_min, bulk_tier_1_max, bulk_tier_1_unit_price,
  bulk_tier_2_min, bulk_tier_2_unit_price, mix_match_bundle_enabled,
  mix_match_bundle_group, mix_match_bundle_size, mix_match_bundle_price, default_online_price
FROM public.products WHERE status = 'published';
REVOKE ALL ON public.published_product_catalog FROM PUBLIC;
GRANT SELECT ON public.published_product_catalog TO taptaptap_app;

-- The application role is shared by public and authenticated requests.
-- RLS gates all administrative table access on the verified transaction identity.
CREATE POLICY neon_admin_products ON public.products TO taptaptap_app
  USING (public.is_admin()) WITH CHECK (public.is_admin());
GRANT SELECT ON public.products TO taptaptap_app;
GRANT INSERT (name, slug, short_description, description, product_type, category,
  price_single, price_bundle, bundle_savings, card_image_url, detail_image_url,
  mockup_image_url, included_features, cta_label, cta_href, status, display_order,
  sku, current_unit_cost, low_stock_threshold, track_inventory, default_online_price,
  default_physical_price, bulk_enabled, bulk_tier_1_min, bulk_tier_1_max,
  bulk_tier_1_unit_price, bulk_tier_2_min, bulk_tier_2_unit_price,
  mix_match_bundle_enabled, mix_match_bundle_group, mix_match_bundle_size, mix_match_bundle_price)
  ON public.products TO taptaptap_app;
GRANT UPDATE (name, slug, short_description, description, product_type, category,
  price_single, price_bundle, bundle_savings, card_image_url, detail_image_url,
  mockup_image_url, included_features, cta_label, cta_href, status, display_order,
  sku, current_unit_cost, low_stock_threshold, track_inventory, default_online_price,
  default_physical_price, bulk_enabled, bulk_tier_1_min, bulk_tier_1_max,
  bulk_tier_1_unit_price, bulk_tier_2_min, bulk_tier_2_unit_price,
  mix_match_bundle_enabled, mix_match_bundle_group, mix_match_bundle_size, mix_match_bundle_price)
  ON public.products TO taptaptap_app;
GRANT DELETE ON public.products TO taptaptap_app;

CREATE POLICY neon_admin_map ON public.public_map_locations TO taptaptap_app
  USING (public.is_admin()) WITH CHECK (public.is_admin());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.public_map_locations TO taptaptap_app;
CREATE POLICY neon_admin_sales_read ON public.sales FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_items_read ON public.sale_items FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_payments_read ON public.payments FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_expenses_read ON public.sale_expenses FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_movements_read ON public.inventory_movements FOR SELECT TO taptaptap_app USING (public.is_admin());
CREATE POLICY neon_admin_analytics_read ON public.analytics_events FOR SELECT TO taptaptap_app USING (public.is_admin());
GRANT SELECT ON public.sales, public.sale_items, public.payments, public.sale_expenses,
  public.inventory_movements, public.analytics_events TO taptaptap_app;
-- Public analytics ingestion has no read or update privileges.
CREATE POLICY neon_analytics_insert ON public.analytics_events FOR INSERT TO taptaptap_app
  WITH CHECK (char_length(session_id) BETWEEN 8 AND 128);
GRANT INSERT (session_id, event_name, page_path, product_id, metadata, referrer)
  ON public.analytics_events TO taptaptap_app;

-- Public product images only; never store customer artwork or private files here.
CREATE TABLE public.product_image_assets (
  object_key text PRIMARY KEY CHECK (object_key ~ '^[a-zA-Z0-9_-]+/[0-9a-f-]{36}\.(png|jpg|webp)$'),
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
COMMIT;
