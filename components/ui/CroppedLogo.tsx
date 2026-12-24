"use client";

import { useState } from "react";
import { defaultLogoCrop, type LogoCrop } from "@/lib/logo-crop";

export function CroppedLogo({ src, crop = defaultLogoCrop, alt = "", onLoadRatio }: {
  src: string; crop?: LogoCrop; alt?: string; onLoadRatio?: (ratio: number) => void;
}) {
  const [ratio, setRatio] = useState(1);
  return <div className="relative h-full w-full overflow-hidden rounded-full">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src} alt={alt} draggable={false}
      onLoad={event => {
        const image = event.currentTarget;
        const value = image.naturalWidth / image.naturalHeight;
        if (Number.isFinite(value) && value > 0) { setRatio(value); onLoadRatio?.(value); }
      }}
      className="pointer-events-none absolute max-w-none select-none"
      style={{ width: `${Math.max(1, ratio) * 100}%`, height: `${Math.max(1, 1 / ratio) * 100}%`,
        left: `${50 + crop.x * 100}%`, top: `${50 + crop.y * 100}%`,
        transform: `translate(-50%, -50%) scale(${crop.zoom})` }} />
  </div>;
}
