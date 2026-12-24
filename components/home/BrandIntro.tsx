"use client";

import { useEffect, useRef } from "react";

export function BrandIntro() {
  const intro = useRef<HTMLDivElement>(null);
  const notified = useRef(false);
  function complete() {
    if (notified.current) return;
    notified.current = true;
    document.documentElement.dataset.brandIntroComplete = "true";
    window.dispatchEvent(new Event("brand-intro-complete"));
  }

  useEffect(() => {
    const node = intro.current;
    if (!node) return;
    // Hydration may occur after the CSS exit has already finished.
    if (getComputedStyle(node).visibility === "hidden") complete();
    else delete document.documentElement.dataset.brandIntroComplete;
  }, []);

  return (
    <div ref={intro} className="brand-intro" aria-hidden="true"
      onAnimationEnd={event => {
        if (event.target === event.currentTarget && event.animationName === "brand-exit") complete();
      }}
    >
      <span className="brand-intro-ring" />
      <div className="brand-intro-mark">
        <span className="brand-intro-glass" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="brand-intro-light" src="/images/branding/taptaptap-logo-light-transparent.webp" alt="" />
        <img className="brand-intro-dark" src="/images/branding/taptaptap-logo-dark-transparent.webp" alt="" />
      </div>
    </div>
  );
}
