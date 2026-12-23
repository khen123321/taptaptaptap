"use client";

import { useId } from "react";
import { Modal } from "@/components/ui/Modal";
import { ProductOptions } from "./ProductOptions";
import type { Product } from "@/types/product";
import type { OrderContactDetails } from "@/components/products/OrderContactModal";

type ProductDetailsModalProps = {
  product: Product | null;
  onClose: () => void;
  onOrder: (order: OrderContactDetails) => void;
};

export function ProductDetailsModal({ product, onClose, onOrder }: ProductDetailsModalProps) {
  const titleId = useId();
  if (!product) return null;

  return (
    <Modal titleId={titleId} closeLabel="Close product details" onClose={onClose} className="max-w-5xl">
      <div className="-mt-11 grid lg:grid-cols-[0.95fr_1.05fr]">
        <div className="relative h-[min(33dvh,22rem)] theme-subtle lg:h-auto lg:min-h-[26rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-contain" />
        </div>
        <div className="min-w-0 p-4 pb-2 sm:p-6 lg:p-8">
          <h2 id={titleId} className="text-xl font-bold leading-tight theme-text sm:text-2xl lg:pr-10">
            {product.name}
          </h2>
          <p className="mt-2 text-sm leading-6 theme-text-secondary">{product.description}</p>
          <ProductOptions product={product} source="product-details-modal" onOrder={onOrder} />
        </div>
      </div>
    </Modal>
  );
}
