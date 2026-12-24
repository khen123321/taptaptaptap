import "server-only";
import { neonQuery } from "./db";
import { getNeonAdminAccess } from "./identity";
import { withVerifiedSubject } from "./verified-db";
import type { ProductRow, InventoryMovementRow, SaleRow, PaymentRow } from "@/types/database";

async function adminQuery<T extends import("pg").QueryResultRow>(sql: string, values: unknown[] = []) {
  const access = await getNeonAdminAccess();
  if (access.status !== "admin") throw new Error("Admin authorization required.");
  return withVerifiedSubject(access.session.userId, query => query<T>(sql, values));
}

async function operation(sql: string, args: unknown[], actorIndex: number) {
  const access = await getNeonAdminAccess();
  if (access.status !== "admin") throw new Error("Admin authorization required.");
  const verified = [...args];
  verified[actorIndex] = access.session.profileId;
  return withVerifiedSubject(access.session.userId, query => query(sql, verified));
}

// Public projections never include internal costs or private notes.
const publicColumns = `id, name, slug, short_description, description, product_type,
  category, price_single, price_bundle, bundle_savings, card_image_url,
  detail_image_url, mockup_image_url, included_features, cta_label, cta_href,
  status, display_order, bulk_enabled, bulk_tier_1_min, bulk_tier_1_max,
  bulk_tier_1_unit_price, bulk_tier_2_min, bulk_tier_2_unit_price,
  mix_match_bundle_enabled, mix_match_bundle_group, mix_match_bundle_size,
  mix_match_bundle_price, default_online_price`;

export const neonProducts = {
  published: () => neonQuery(`select ${publicColumns} from public.published_product_catalog
    where status = 'published' order by display_order, created_at`),
  bySlug: async (slug: string) => (await neonQuery(`select ${publicColumns}
    from public.published_product_catalog where status = 'published' and slug = $1 limit 1`, [slug]))[0],
  admin: () => adminQuery<ProductRow>(`select * from public.products order by updated_at desc`),
};

export const neonInventory = {
  history: (productId: string | null = null) => adminQuery<InventoryMovementRow>(
    `select * from public.inventory_movements where ($1::uuid is null or product_id = $1)
      order by created_at desc limit 200`, [productId]),
};

export const neonSales = {
  list: () => adminQuery<SaleRow>(`select * from public.sales where deleted_at is null order by created_at desc`),
  payments: (saleId: string) => adminQuery<PaymentRow>(`select * from public.payments where sale_id = $1`, [saleId]),
  items: (saleId: string) => adminQuery(`select * from public.sale_items where sale_id = $1 order by created_at`, [saleId]),
  expenses: (saleId: string) => adminQuery(`select * from public.sale_expenses where sale_id = $1 order by created_at`, [saleId]),
};

export const neonMaps = {
  publicMarkers: () => neonQuery(`select city_name, province_name,
    city_latitude, city_longitude, display_count from public.public_map_display order by city_name`),
  admin: () => adminQuery(`select * from public.public_map_locations order by city_name, province_name`),
};

export const neonAnalytics = {
  record: (event: { sessionId: string; eventName: string; pagePath: string;
    productId: string | null; metadata: unknown; referrer: string | null }) =>
    neonQuery(`insert into public.analytics_events
      (session_id, event_name, page_path, product_id, metadata, referrer)
      values ($1,$2,$3,$4::uuid,$5::jsonb,$6)`,
      [event.sessionId, event.eventName, event.pagePath, event.productId, JSON.stringify(event.metadata), event.referrer]),
  adminEvents: (since: string) => adminQuery(`select * from public.analytics_events
    where created_at >= $1::timestamptz order by created_at desc`, [since]),
};

// Explicit signatures preserve database-side pricing, locking and snapshots.
// The candidate auth.uid() denies until a verified identity integration is
// approved. Do not call these with caller-supplied actor IDs.
export const neonOperations = {
  adjustInventory: async (args: unknown[]) => operation(
    `select * from public.adjust_product_inventory($1::uuid,$2::integer,$3::text,$4::text,$5::text,
      $6::uuid,$7::text,$8::numeric,$9::text,$10::numeric,$11::date,$12::boolean)`, args, 5),
  recordSale: (args: unknown[]) => operation(
    `select public.record_quick_physical_sale($1::uuid,$2::text,$3::integer,$4::numeric,$5::text,
      $6::text,$7::text,$8::uuid,$9::text,$10::text,$11::timestamptz,$12::jsonb,$13::jsonb) as result`, args, 7),
  completeSale: (saleId: string, actor: string, key: string | null, soldAt: string | null) =>
    operation(`select public.complete_pending_quick_sale($1::uuid,$2::uuid,$3::text,$4::timestamptz) as result`,
      [saleId, actor, key, soldAt], 1),
  cancelSale: (saleId: string, reason: string | null, actor: string, key: string | null) =>
    operation(`select public.cancel_quick_sale($1::uuid,$2::text,$3::uuid,$4::text) as result`,
      [saleId, reason, actor, key], 2),
  deleteSale: (saleId: string, reason: string | null, actor: string, key: string | null) =>
    operation(`select public.soft_delete_quick_sale($1::uuid,$2::text,$3::uuid,$4::text) as result`,
      [saleId, reason, actor, key], 2),
  updateSale: (args: unknown[]) => operation(
    `select public.update_quick_sale($1::uuid,$2::uuid,$3::text,$4::integer,$5::numeric,$6::text,
      $7::text,$8::text,$9::uuid,$10::text,$11::timestamptz,$12::jsonb,$13::jsonb) as result`, args, 8),
};
