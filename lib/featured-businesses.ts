import "server-only";
import { createSupabaseSecretClient } from "@/lib/supabase/server";
import { parseLogoCrop, type LogoCrop } from "@/lib/logo-crop";

export type FeaturedBusiness = {
  id: string; name: string; description: string; location: string;
  website_url: string | null; logo_path: string; is_visible: boolean; display_order: number;
  logo_crop?: LogoCrop | null;
};

export function featuredLogoUrl(path: string) {
  const client = createSupabaseSecretClient();
  return client?.storage.from("featured-business-logos").getPublicUrl(path).data.publicUrl ?? "";
}

export async function getFeaturedBusinesses(admin = false): Promise<FeaturedBusiness[]> {
  const client = createSupabaseSecretClient();
  if (!client) {
    if (admin) throw new Error("Supabase storage is not configured.");
    return [];
  }
  let query = client.from("featured_businesses").select("*").order("display_order").order("name");
  if (!admin) query = query.eq("is_visible", true);
  const { data, error } = await query;
  if (error) {
    if (admin) throw new Error("Could not load featured businesses.");
    console.error("Featured businesses unavailable", error.code);
    return [];
  }
  return (data ?? []).map(row => ({ ...row, logo_crop: parseLogoCrop(row.logo_crop) })) as FeaturedBusiness[];
}
