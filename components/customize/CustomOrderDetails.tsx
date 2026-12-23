"use client";

import { Minus, Plus } from "lucide-react";

type CustomOrderDetailsProps = {
  destinationUrl: string;
  quantity: number;
  notes: string;
  urlError: string;
  onDestinationUrlChange: (value: string) => void;
  onQuantityChange: (value: number) => void;
  onNotesChange: (value: string) => void;
};

export function CustomOrderDetails({
  destinationUrl,
  quantity,
  notes,
  urlError,
  onDestinationUrlChange,
  onQuantityChange,
  onNotesChange,
}: CustomOrderDetailsProps) {
  return (
    <div className="space-y-4 border-t pt-4 theme-border">
      <div>
        <label htmlFor="destination-url" className="text-sm font-bold theme-text">
          NFC destination URL
        </label>
        <input
          id="destination-url"
          type="url"
          value={destinationUrl}
          onChange={(event) => onDestinationUrlChange(event.target.value)}
          placeholder="https://..."
          aria-invalid={Boolean(urlError)}
          aria-describedby={urlError ? "destination-error" : "destination-help"}
          className="mt-2 min-h-12 w-full rounded-md border theme-border bg-[var(--surface-secondary)] px-3 text-base theme-text outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[#00A8C0]/25"
        />
        <p id="destination-help" className="mt-2 text-xs leading-5 theme-text-muted">
          Enter your review page, menu, website, or social link.
        </p>
        {urlError ? (
          <p id="destination-error" role="alert" className="mt-2 text-sm [color:var(--form-error)]">
            {urlError}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between">
        <label className="text-sm font-bold theme-text" htmlFor="quantity-display">
          Quantity
        </label>
        <div className="inline-flex rounded-md border theme-border bg-[var(--surface-secondary)] p-1">
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
            className="inline-flex h-11 w-11 items-center justify-center rounded theme-text transition hover:bg-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <output
            id="quantity-display"
            className="flex h-11 min-w-14 items-center justify-center px-3 text-sm font-bold theme-text"
          >
            {quantity}
          </output>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => onQuantityChange(quantity + 1)}
            className="inline-flex h-11 w-11 items-center justify-center rounded theme-text transition hover:bg-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="notes" className="text-sm font-bold theme-text">
          Special instructions (optional)
        </label>
        <textarea
          id="notes"
          value={notes}
          onChange={(event) => onNotesChange(event.target.value)}
          placeholder="Design or setup notes"
          rows={2}
          className="mt-2 w-full resize-y rounded-md border theme-border bg-[var(--surface-secondary)] px-3 py-3 text-base leading-6 theme-text outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[#00A8C0]/25"
        />
      </div>
    </div>
  );
}
