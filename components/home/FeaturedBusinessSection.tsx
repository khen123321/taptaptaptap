import { getFeaturedBusinesses, featuredLogoUrl } from "@/lib/featured-businesses";
import { FeaturedBusinessNetwork } from "./FeaturedBusinessNetwork";

export async function FeaturedBusinessSection() {
  const partners = await getFeaturedBusinesses();
  if (!partners.length) return null;
  return <FeaturedBusinessNetwork partners={partners.map(p => ({
    ...p, logoUrl: featuredLogoUrl(p.logo_path),
  }))} />;
}
