import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ProductGrid } from "@/components/products/ProductGrid";
import { Button } from "@/components/ui/Button";
import { getPublishedProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Products | TapTapTap",
  description:
    "Browse TapTapTap ready-made NFC table signs and customize your own NFC sign design.",
};

export default async function ProductsPage() {
  const products = await getPublishedProducts();

  return (
    <div className="min-h-screen theme-page storefront">
      <Navbar />
      <main className="theme-section px-4 pb-10 pt-24 sm:px-6 sm:pb-14 sm:pt-28 lg:px-8">
        <section className="mx-auto max-w-7xl">
          <h1 className="text-3xl font-bold leading-tight theme-text sm:text-4xl">NFC products</h1>

          <ProductGrid products={products} />

          <section className="mt-8 border-t theme-border pt-6 lg:flex lg:items-center lg:justify-between lg:gap-8">
            <h2 className="text-xl font-semibold theme-text">
              Preview your artwork on an NFC sign
            </h2>
            <Button href="/customize" className="mt-3 w-full lg:mt-0 lg:w-auto">
              Try the Customizer
            </Button>
          </section>
        </section>
      </main>
      <Footer />
    </div>
  );
}
