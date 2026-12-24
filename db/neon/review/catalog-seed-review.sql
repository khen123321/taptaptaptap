-- OPTIONAL REVIEW ONLY: seed missing original catalog entries. Existing rows are never changed.
-- Inventory and financial data are not imported. Review before any execution.
BEGIN;
LOCK TABLE public.products IN SHARE ROW EXCLUSIVE MODE;
DO $check$
BEGIN
  IF current_user <> 'neondb_owner' THEN RAISE EXCEPTION 'Trusted owner required'; END IF;
  IF EXISTS (SELECT 1 FROM public.products) THEN
    RAISE EXCEPTION 'Catalog is not empty; review existing products before seeding';
  END IF;
END;
$check$;
insert into public.products (
  name,
  slug,
  short_description,
  description,
  product_type,
  category,
  price_single,
  price_bundle,
  bundle_savings,
  card_image_url,
  detail_image_url,
  mockup_image_url,
  included_features,
  cta_label,
  cta_href,
  status,
  display_order,
  track_inventory,
  bulk_enabled, bulk_tier_1_min, bulk_tier_1_max, bulk_tier_1_unit_price,
  bulk_tier_2_min, bulk_tier_2_unit_price,
  mix_match_bundle_enabled, mix_match_bundle_group, mix_match_bundle_size, mix_match_bundle_price
) values
(
  'Google Review NFC Sign',
  'google-review-nfc-sign',
  'Make leaving a Google review as simple as tapping a phone.',
  'Make leaving a Google review as simple as tapping a phone.',
  'standard',
  'nfc-signs',
  899,
  1499,
  299,
  '/images/products/google-review-sign.png',
  '/images/products/google-review-sign.png',
  null,
  '["Free nationwide shipping","Google Review integration","Initial NFC setup & programming","Ready-to-use setup","Business link setup","Setup assistance","No monthly subscription"]'::jsonb,
  'Order Google Review Sign',
  'mailto:taptaptap.official@outlook.com?subject=Order%20Google%20Review%20NFC%20Sign',
  'published',
  1, true, true, 10, 24, 599, 25, 499, true, 'standard_nfc_card', 2, 1499
),
(
  'Facebook Follow NFC Sign',
  'facebook-follow-nfc-sign',
  'Let customers instantly open and follow your Facebook Page with one tap.',
  'Let customers instantly open and follow your Facebook Page with one tap.',
  'standard',
  'nfc-signs',
  899,
  1499,
  299,
  '/images/products/facebook-follow-sign.png',
  '/images/products/facebook-follow-sign.png',
  null,
  '["Free nationwide shipping","Facebook Page integration","Initial NFC setup & programming","Ready-to-use setup","Business link setup","Setup assistance","No monthly subscription"]'::jsonb,
  'Order Facebook Sign',
  'mailto:taptaptap.official@outlook.com?subject=Order%20Facebook%20NFC%20Sign',
  'published',
  2, true, true, 10, 24, 599, 25, 499, true, 'standard_nfc_card', 2, 1499
),
(
  'Custom Branded NFC Sign',
  'custom-branded-nfc-sign',
  'Create an NFC sign using your business logo, colors, branding, and custom artwork.',
  'Create an NFC sign using your business logo, colors, branding, and custom artwork.',
  'custom',
  'custom',
  1099,
  1899,
  299,
  '/images/products/custom-branded-card.png',
  '/images/products/custom-branded-card.png',
  '/images/products/mockups/blank-nfc-stand.png',
  '["Free nationwide shipping","Initial NFC setup & programming","Business link integration","Ready-to-use setup","Business logo","Business name","Brand colors","Personalized NFC sign design","QR-code backup","Setup assistance","No monthly subscription"]'::jsonb,
  'Customize Yours',
  '/customize',
  'published',
  3, true, false, 10, 24, null, 25, null, false, null, 2, null
)
on conflict (slug) do nothing;
COMMIT;

