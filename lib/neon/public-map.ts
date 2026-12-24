import "server-only";
import { neonQuery } from "./db";

// Staged only. The active public map uses the local capture until a separately
// approved import and read-access review. Empty results must remain empty.
export async function getNeonPublicMapRows() {
  return neonQuery<{
    city_name: string;
    province_name: string | null;
    city_latitude: string;
    city_longitude: string;
    display_count: number;
  }>(`select city_name, province_name, city_latitude, city_longitude, display_count
      from public.public_map_display order by city_name, province_name`);
}
