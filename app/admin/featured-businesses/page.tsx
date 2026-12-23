import { requireAdmin } from "@/lib/admin-auth";
import { AdminDenied } from "@/components/admin/AdminDenied";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminPageHeader } from "@/components/admin/AdminUI";
import { FeaturedBusinessesManager } from "@/components/admin/FeaturedBusinessesManager";
import { getFeaturedBusinesses, featuredLogoUrl } from "@/lib/featured-businesses";

export const dynamic = "force-dynamic";
export default async function FeaturedBusinessesPage() {
  const access = await requireAdmin();
  if (access.status !== "admin") return <AdminDenied />;
  const businesses = await getFeaturedBusinesses(true);
  return <AdminShell session={access.session}>
    <AdminPageHeader eyebrow="Website" title="Featured Businesses" description="Manage partners displayed in the public business network." />
    <div className="mt-6"><FeaturedBusinessesManager businesses={businesses.map(b => ({ ...b, logoUrl: featuredLogoUrl(b.logo_path) }))} /></div>
  </AdminShell>;
}
