import "server-only";
import { getNeonAdminAccess } from "./identity";
import { withVerifiedSubject } from "./verified-db";
import type { ProductInput } from "@/types/database";

async function requireNeonAdmin() {
  const access = await getNeonAdminAccess();
  if (access.status !== "admin") throw new Error("Admin authorization required.");
  return access.session;
}

async function adminQuery(sql: string, values: unknown[]) {
  const actor = await requireNeonAdmin();
  return withVerifiedSubject(actor.userId, query => query(sql, values));
}

// Column names come exclusively from this allowlist, never from request keys.
const productFields = [
  "name", "slug", "short_description", "description", "product_type", "category",
  "price_single", "price_bundle", "bundle_savings", "card_image_url", "detail_image_url",
  "mockup_image_url", "included_features", "cta_label", "cta_href", "status", "display_order",
  "sku", "current_unit_cost", "low_stock_threshold", "track_inventory", "default_online_price",
  "default_physical_price", "bulk_enabled", "bulk_tier_1_min", "bulk_tier_1_max",
  "bulk_tier_1_unit_price", "bulk_tier_2_min", "bulk_tier_2_unit_price",
  "mix_match_bundle_enabled", "mix_match_bundle_group", "mix_match_bundle_size", "mix_match_bundle_price",
] as const satisfies readonly (keyof ProductInput)[];

export async function saveNeonProduct(input: ProductInput, id: string | null = null) {
  await requireNeonAdmin();
  const fields = productFields.filter(key => input[key] !== undefined);
  const values = fields.map(key => key === "included_features" ? JSON.stringify(input[key]) :
    (key === "sku" || key === "mix_match_bundle_group") && !input[key] ? null : input[key]);
  if (id) {
    return adminQuery(`update public.products set ${fields.map((key, i) => `${key}=$${i + 1}`).join(",")}
      where id=$${fields.length + 1}::uuid returning *`, [...values, id]);
  }
  return adminQuery(`insert into public.products (${fields.join(",")})
    values (${fields.map((_, i) => `$${i + 1}`).join(",")}) returning *`, values);
}

export async function setNeonProductStatus(id: string, status: ProductInput["status"]) {
  await requireNeonAdmin();
  return adminQuery("update public.products set status=$1 where id=$2::uuid returning *", [status, id]);
}

export async function saveNeonMapLocation(input: {
  cityName: string; provinceName: string | null; regionName: string | null;
  latitude: number; longitude: number; providerId: string; displayCount: number;
  isVisible: boolean; notes: string | null;
}, id: string | null = null) {
  const actor = await requireNeonAdmin();
  const values = [input.cityName, input.provinceName, input.regionName, input.latitude,
    input.longitude, input.providerId, input.displayCount, input.isVisible, input.notes];
  if (id) return adminQuery(`update public.public_map_locations set city_name=$1, province_name=$2,
    region_name=$3, city_latitude=$4, city_longitude=$5, city_provider_id=$6, display_count=$7,
    is_visible=$8, notes=$9 where id=$10::uuid returning *`, [...values, id]);
  return adminQuery(`insert into public.public_map_locations
    (city_name,province_name,region_name,city_latitude,city_longitude,city_provider_id,
      display_count,is_visible,notes,created_by_profile_id)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::uuid) returning *`, [...values, actor.profileId]);
}
