import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductPageOptions } from "@/components/products/ProductOptions";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { Button } from "@/components/ui/Button";
import { getPublishedProductBySlug } from "@/lib/products";

type ProductPageProps = PageProps<"/products/[slug]">;

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);

  if (!product) {
    return {
      title: "Product Not Found | TapTapTap",
    };
  }

  return {
    title: `${product.name} | TapTapTap`,
    description: product.description,
    openGraph: {
      title: `${product.name} | TapTapTap`,
      description: product.description,
      images: [
        {
          url: product.image,
          alt: product.name,
        },
      ],
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return (
    <div className="min-h-screen theme-page storefront">
      <Navbar />
      <main className="theme-section px-4 pb-10 pt-24 sm:px-6 sm:pb-14 sm:pt-28 lg:px-8">
        <section className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[0.95fr_1fr] lg:items-center lg:gap-10">
          <div className="h-[min(35dvh,24rem)] overflow-hidden rounded-lg theme-subtle lg:aspect-square lg:h-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-contain"
            />
          </div>

          <div>
            <h1 className="text-2xl font-bold leading-tight theme-text sm:text-3xl">{product.name}</h1>
            <p className="mt-2 leading-6 theme-text-secondary">{product.description}</p>
            <ProductPageOptions product={product} />
            <Button href="/products" variant="secondary" className="mt-3 w-full sm:w-auto">
              View All Products
            </Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
