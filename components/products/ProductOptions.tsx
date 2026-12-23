"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { OrderContactModal, type OrderContactDetails } from "./OrderContactModal";
import { formatPhp } from "@/lib/format";
import type { Product } from "@/types/product";

type ProductOptionsProps = {
  product: Product;
  source: "product-details-modal" | "product-detail-page";
  onOrder: (order: OrderContactDetails) => void;
};

export function ProductOptions({ product, onOrder, source }: ProductOptionsProps) {
  const [selectedPackage, setSelectedPackage] = useState<"one" | "two">("one");
  const selectedPrice =
    selectedPackage === "one" ? product.buyOnePrice : product.buyTwoPrice;
  const selectedPackageLabel = selectedPackage === "one" ? "Buy 1" : "Buy 2";
  const selectedQuantity = selectedPackage === "one" ? 1 : 2;
  const opensCustomizer = product.type === "custom" && /^\/customize(?:[?#]|$)/.test(product.ctaHref);
  const customizerUrl = opensCustomizer ? new URL(product.ctaHref, "https://www.taptaptap.shop") : null;
  if (customizerUrl) {
    customizerUrl.searchParams.set("product", product.slug);
    customizerUrl.searchParams.set("quantity", String(selectedQuantity));
  }
  const packageOptions = [
    {
      id: "one" as const,
      label: "Buy 1",
      price: product.buyOnePrice,
    },
    {
      id: "two" as const,
      label: "Buy 2",
      price: product.buyTwoPrice,
    },
  ];

  return (
    <div className="mt-5">
      <fieldset>
        <legend className="text-sm font-semibold theme-text">Choose a package</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {packageOptions.map((option) => {
            const selected = selectedPackage === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedPackage(option.id)}
                className={`rounded-md border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "theme-border hover:border-[var(--accent)]"
                }`}
              >
                <span className="flex items-center justify-between text-sm font-medium theme-text-secondary">
                  {option.label}
                  {selected && <Check className="h-4 w-4 theme-accent" aria-hidden />}
                </span>
                <span className="mt-1 block text-xl font-bold tabular-nums theme-text sm:text-2xl">
                  {formatPhp(option.price)}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>
      {customizerUrl ? (
        <Button
          href={customizerUrl.pathname + customizerUrl.search + customizerUrl.hash}
          className="mt-4 w-full"
          data-analytics-event="shop_click"
          data-analytics-cta={product.ctaLabel}
          data-analytics-source={source}
        >
          {product.ctaLabel}
        </Button>
      ) : (
        <button
          type="button"
          onClick={() =>
            onOrder({
              productId: product.id,
              productName: product.name,
              productType: product.type,
              packageLabel: selectedPackageLabel,
              quantity: selectedQuantity,
              price: selectedPrice,
            })
          }
          data-analytics-event="shop_click"
          data-analytics-cta={product.ctaLabel}
          data-analytics-source={source}
          className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--button-primary-text)] transition hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {product.ctaLabel}
        </button>
      )}
      {product.includedFeatures.length > 0 && (
        <details className="mt-4 border-t theme-border">
          <summary className="cursor-pointer py-3 text-sm font-semibold theme-text">What’s included</summary>
          <ul className="grid gap-2 text-sm leading-5 theme-text-secondary sm:grid-cols-2">
            {product.includedFeatures.map((feature) => (
              <li key={feature} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 theme-accent" aria-hidden />
                {feature}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function ProductPageOptions({ product }: { product: Product }) {
  const [order, setOrder] = useState<OrderContactDetails | null>(null);

  return (
    <>
      <ProductOptions product={product} source="product-detail-page" onOrder={setOrder} />
      <OrderContactModal order={order} onClose={() => setOrder(null)} />
    </>
  );
}
