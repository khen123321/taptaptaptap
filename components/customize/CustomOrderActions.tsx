"use client";

import { Mail, MessageCircle, RotateCcw, Send } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useState } from "react";

const email = "taptaptap.official@outlook.com";
const facebookUrl = "https://www.facebook.com/profile.php?id=61592859069891";

type CustomOrderActionsProps = {
  canRequest: boolean;
  onRequest: () => boolean;
  onReset: () => void;
};

export function CustomOrderActions({
  canRequest,
  onRequest,
  onReset,
}: CustomOrderActionsProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const handleRequest = () => {
    if (onRequest()) {
      setModalOpen(true);
    } else if (!canRequest) {
      document.getElementById("destination-url")?.focus();
    }
  };

  return (
    <div>
      <p className="mb-3 text-xs leading-5 theme-text-muted">
        Final price depends on quantity and customization.
      </p>
      <div className="grid gap-2">
        <button
          type="button"
          onClick={handleRequest}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--button-primary-text)] transition hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <Send className="h-4 w-4" aria-hidden />
          Request This Design
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border theme-border px-5 text-sm font-semibold theme-text transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          Reset Customization
        </button>
      </div>

      {modalOpen ? (
        <Modal
          titleId="request-ready-title"
          closeLabel="Close design request"
          onClose={() => setModalOpen(false)}
          className="max-w-lg p-5 sm:p-6"
        >
          <h2 id="request-ready-title" className="-mt-10 pr-12 text-xl font-bold theme-text sm:text-2xl">
            Request your design
          </h2>
          <p className="mt-4 text-sm leading-6 theme-text-secondary">
            Send your artwork, destination link, and quantity by email or Facebook to confirm the order.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <a
              href={`mailto:${email}`}
              data-analytics-event="email_click"
              data-analytics-cta="customizer-email-order"
              data-analytics-source="customizer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--button-primary-text)] transition hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <Mail className="h-4 w-4" aria-hidden />
              Email TapTapTap
            </a>
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Message TapTapTap on Facebook, opens in a new tab"
              data-analytics-event="facebook_click"
              data-analytics-cta="customizer-facebook-order"
              data-analytics-source="customizer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border theme-border px-4 text-sm font-semibold theme-text transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden />
              Facebook
            </a>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
