"use client";

import type { PointerEvent, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatPhp } from "@/lib/format";
import { getMatrix3dForQuad, getQuadSize } from "@/lib/perspective";
import type { FitMode, MockupProduct, UploadedDesign } from "@/types/customize";

type MockupPreviewProps = {
  quantity: number;
  singlePrice?: number;
  bundlePrice?: number;
  product: MockupProduct;
  uploadedImage: UploadedDesign | null;
  fitMode: FitMode;
  zoom: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  onOffsetChange: (offset: { x: number; y: number }) => void;
  onFitModeChange: (mode: FitMode) => void;
  onCenter: () => void;
  onReset: () => void;
};

export function MockupPreview({
  quantity,
  singlePrice,
  bundlePrice,
  product,
  uploadedImage,
  fitMode,
  zoom,
  offsetX,
  offsetY,
  rotation,
  onOffsetChange,
  onFitModeChange,
  onCenter,
  onReset,
}: MockupPreviewProps) {
  const mockupFrameRef = useRef<HTMLDivElement>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef({ pointerId: 0, x: 0, y: 0, offsetX: 0, offsetY: 0 });
  const [dragging, setDragging] = useState(false);
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!mockupFrameRef.current) return;

    const observer = new ResizeObserver(([entry]) => {
      setFrameSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });

    observer.observe(mockupFrameRef.current);

    return () => observer.disconnect();
  }, []);

  const artworkPlane = useMemo(() => {
    if (!frameSize.width || !frameSize.height) return null;

    const scaleX = frameSize.width / product.sourceWidth;
    const scaleY = frameSize.height / product.sourceHeight;
    const quad = [
      scalePoint(product.printArea.topLeft, scaleX, scaleY),
      scalePoint(product.printArea.topRight, scaleX, scaleY),
      scalePoint(product.printArea.bottomRight, scaleX, scaleY),
      scalePoint(product.printArea.bottomLeft, scaleX, scaleY),
    ] as const;
    const size = getQuadSize(quad);

    return {
      width: size.width,
      height: size.height,
      transform: getMatrix3dForQuad(size.width, size.height, [...quad]),
    };
  }, [frameSize.height, frameSize.width, product]);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!uploadedImage || !printAreaRef.current) return;
    event.preventDefault();
    printAreaRef.current.setPointerCapture(event.pointerId);
    dragStart.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX,
      offsetY,
    };
    setDragging(true);
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !printAreaRef.current) return;
    event.preventDefault();
    const rect = printAreaRef.current.getBoundingClientRect();
    const dx = ((event.clientX - dragStart.current.x) / rect.width) * 100;
    const dy = ((event.clientY - dragStart.current.y) / rect.height) * 100;
    onOffsetChange({
      x: clamp(dragStart.current.offsetX + dx, -100, 100),
      y: clamp(dragStart.current.offsetY + dy, -100, 100),
    });
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!printAreaRef.current || dragStart.current.pointerId !== event.pointerId) {
      return;
    }
    printAreaRef.current.releasePointerCapture(event.pointerId);
    setDragging(false);
  };

  return (
    <section aria-label="Live preview" className="mx-auto max-w-[min(680px,72svh)]">
      <div className="mb-2 flex items-center justify-between gap-2 text-sm">
        <h2 className="font-semibold theme-text">{product.name}</h2>
        <span aria-live="polite" className="theme-text-secondary">
          {quantity === 2 && bundlePrice ? (
            <>Buy 2 <strong className="theme-text">{formatPhp(bundlePrice)}</strong></>
          ) : singlePrice ? (
            <>From <strong className="theme-text">{formatPhp(singlePrice)}</strong></>
          ) : "Price on request"}
        </span>
      </div>
      <div
        ref={mockupFrameRef}
        className="relative w-full overflow-hidden rounded-md bg-black"
        style={{ aspectRatio: product.aspectRatio }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.mockupImage}
          alt="Blank NFC table sign mockup"
          className="absolute inset-0 h-full w-full object-cover"
        />

        {uploadedImage ? (
          <div
            ref={printAreaRef}
            className="absolute left-0 top-0 z-10 cursor-grab touch-none overflow-hidden active:cursor-grabbing"
            style={{
              width: `${artworkPlane?.width ?? 0}px`,
              height: `${artworkPlane?.height ?? 0}px`,
              borderRadius: "12px",
              transform: artworkPlane?.transform,
              transformOrigin: "0 0",
            }}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            aria-label="Printable design area"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={uploadedImage.url}
              alt="Uploaded artwork preview"
              draggable={false}
              className={`h-full w-full select-none ${
                fitMode === "fit" ? "object-contain" : "object-cover"
              }`}
              style={{
                transform: `translate(${offsetX}%, ${offsetY}%) rotate(${rotation}deg) scale(${zoom / 100})`,
                transformOrigin: "center",
              }}
            />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.24),rgba(255,255,255,0.03)_38%,rgba(0,0,0,0.1)_78%)] mix-blend-soft-light" />
            <div className="pointer-events-none absolute inset-0 border border-black/10" />
          </div>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2">
        <PreviewButton active={fitMode === "fit"} onClick={() => onFitModeChange("fit")}>
          Fit
        </PreviewButton>
        <PreviewButton active={fitMode === "fill"} onClick={() => onFitModeChange("fill")}>
          Fill
        </PreviewButton>
        <PreviewButton onClick={onCenter}>
          Center
        </PreviewButton>
        <PreviewButton onClick={onReset}>Reset</PreviewButton>
      </div>
      <p className="mt-2 text-center text-xs leading-5 theme-text-muted">Final print placement may vary.</p>
    </section>
  );
}

function PreviewButton({
  children,
  active,
  onClick,
}: {
  children: ReactNode;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-1 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A8C0] ${
        active
          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--button-primary-text)]"
          : "theme-border bg-[var(--surface-secondary)] theme-text hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
      }`}
    >
      {children}
    </button>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function scalePoint(point: { x: number; y: number }, scaleX: number, scaleY: number) {
  return {
    x: point.x * scaleX,
    y: point.y * scaleY,
  };
}
