-- Product-only subset of 0005; version 0004 replaces the unapplied map proposal.
-- Does not modify profiles, map data, inventory balances or sales.
DO $check$
BEGIN
  IF current_user <> 'neondb_owner' THEN RAISE EXCEPTION 'Trusted owner required'; END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.products'::regclass) THEN
    RAISE EXCEPTION 'Products RLS must be enabled';
  END IF;
END;
$check$;

GRANT USAGE ON SCHEMA public TO taptaptap_app;
GRANT EXECUTE ON FUNCTION public.is_admin() TO taptaptap_app;

CREATE POLICY neon_admin_products ON public.products TO taptaptap_app
  USING (public.is_admin()) WITH CHECK (public.is_admin());
-- SELECT is restricted to verified admins by RLS. Public reads use the view.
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
