"use client";

import { ArrowRight } from "lucide-react";
import type { KeyboardEvent } from "react";
import { formatPhp } from "@/lib/format";
import type { Product } from "@/types/product";

type ProductCardProps = {
  product: Product;
  homepage?: boolean;
  onViewDetails?: (product: Product) => void;
};

export function ProductCard({ product, onViewDetails, homepage }: ProductCardProps) {
  const image = product.cardImage ?? product.image;

  const openDetails = () => {
    onViewDetails?.(product);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!onViewDetails) return;

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDetails();
    }
  };

  return (
    <article
      role={onViewDetails ? "button" : undefined}
      tabIndex={onViewDetails ? 0 : undefined}
      onClick={onViewDetails ? openDetails : undefined}
      onKeyDown={handleKeyDown}
      className={`group flex h-full flex-col overflow-hidden rounded-lg border theme-card transition hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${homepage ? "motion-safe:hover:-translate-y-1" : ""} ${
        onViewDetails ? "cursor-pointer" : ""
      }`}
    >
      <div className="relative aspect-square overflow-hidden bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt={product.name}
          className={`h-full w-full object-cover ${homepage ? "transition duration-300 motion-safe:group-hover:scale-[1.025]" : ""}`}
        />
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {homepage && (
          <p className="mb-2 text-sm font-semibold theme-accent sm:mb-3">
            {product.type === "custom" ? "Custom Branded" : "Standard Design"}
          </p>
        )}
        <h3 className={`${homepage ? "" : "flex-1"} text-lg font-semibold leading-snug theme-text sm:text-xl`}>{product.name}</h3>
        {homepage && (
          <p className="mt-2 flex-1 text-sm leading-6 theme-text-secondary sm:mt-3">
            {product.description}
          </p>
        )}
        <div className={homepage ? "" : "mt-3 flex flex-wrap items-center justify-between gap-x-3"}>
          {!homepage && (
            <p className="text-sm theme-text-secondary">
              From <span className="text-lg font-bold theme-text">{formatPhp(product.buyOnePrice)}</span>
            </p>
          )}
          {onViewDetails ? (
            <span className={homepage
              ? "mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border theme-border bg-[var(--surface-secondary)] px-5 text-sm font-semibold theme-text transition group-hover:border-[var(--accent)] group-hover:bg-[var(--accent-soft)] sm:mt-6"
              : "inline-flex min-h-11 items-center gap-1 text-sm font-semibold theme-accent group-hover:underline"
            }>
              View Details <ArrowRight className="h-4 w-4" aria-hidden />
            </span>
          ) : (
            <a href={`/products/${product.slug}`} className="inline-flex min-h-11 items-center text-sm font-semibold theme-accent hover:underline">
              View Details
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
