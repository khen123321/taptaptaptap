import "server-only";
import original from "@/data/taptaptap-map.json";

export type PublicPin = Readonly<{
  city_name: string;
  province_name: string | null;
  display_count: number;
  svg_x: number;
  svg_y: number;
}>;

export const mapViewBox = original.svg_viewBox;

export function capturedMap() {
  const markers: PublicPin[] = [];
  const seen = new Set<string>();
  let totalBusinesses = 0;
  for (const row of original.markers) {
    if (!row.is_visible) continue;
    const { city_name, province_name, display_count, svg_x, svg_y } = row;
    const key = JSON.stringify([city_name, province_name ?? ""].map(
      part => part.trim().normalize("NFC").toLowerCase()
    ));
    if (!city_name.trim() || !Number.isSafeInteger(display_count) || display_count < 0 ||
        !Number.isFinite(svg_x) || !Number.isFinite(svg_y) || seen.has(key)) {
      throw new Error("Invalid public map marker");
    }
    seen.add(key);
    markers.push({ city_name, province_name, display_count, svg_x, svg_y });
    totalBusinesses += display_count;
  }
  return { markers, citiesReached: markers.length, totalBusinesses };
}
