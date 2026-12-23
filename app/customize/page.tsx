import type { Metadata } from "next";
import { CustomizerLayout } from "@/components/customize/CustomizerLayout";
import { Footer } from "@/components/layout/Footer";
import { getPublishedProductBySlug } from "@/lib/products";
import { Navbar } from "@/components/layout/Navbar";

export const metadata: Metadata = {
  title: "Customize NFC Product | TapTapTap",
  description:
    "Upload your artwork and preview how it could look on a custom TapTapTap NFC table sign.",
};

export default async function CustomizePage({ searchParams }: PageProps<"/customize">) {
  const { product, quantity } = await searchParams;
  const slug = typeof product === "string" && /^[a-z0-9-]+$/.test(product)
    ? product
    : "custom-branded-nfc-sign";
  const item = await getPublishedProductBySlug(slug);
  const sign = item?.type === "custom" && /^\/customize(?:[?#]|$)/.test(item.ctaHref) ? item : null;
  const initialQuantity = quantity === "2" ? 2 : 1;

  return (
    <div className="min-h-screen theme-page storefront">
      <Navbar />
      <main className="theme-section px-4 pb-10 pt-24 sm:px-6 sm:pb-14 sm:pt-28 lg:px-8">
        <section className="mx-auto max-w-xl lg:max-w-7xl [--form-error:#a31818] [[data-theme=dark]_&]:[--form-error:#ffb4b4]">
          <h1 className="text-2xl font-bold leading-tight theme-text sm:text-3xl">
            Customize your NFC sign
          </h1>
          <div className="mt-4 lg:mt-6">
            <CustomizerLayout
              key={`${slug}:${initialQuantity}`}
              initialQuantity={initialQuantity}
              singlePrice={sign?.buyOnePrice}
              bundlePrice={sign?.buyTwoPrice}
            />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
