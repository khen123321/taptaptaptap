"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SectionHeading } from "@/components/ui/SectionHeading";

const steps = [
  {
    title: "Choose",
    description: "Choose the NFC product that fits your business.",
  },
  {
    title: "Customize",
    description: "Send us your business details, branding, and destination link.",
  },
  {
    title: "We Program It",
    description: "TapTapTap programs and tests your NFC product.",
  },
  {
    title: "Ready to Tap",
    description: "Place it in your business and let customers tap.",
  },
];

export function HowItWorks() {
  const timeline = useRef<HTMLOListElement>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const node = timeline.current;
    if (!node) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let observer: IntersectionObserver | undefined;
    let visible = false;
    let introDone = !document.querySelector(".brand-intro") ||
      document.documentElement.dataset.brandIntroComplete === "true" ||
      getComputedStyle(document.querySelector(".brand-intro")!).visibility === "hidden";
    const tryStart = () => {
      if (visible && introDone) finish();
    };
    const onIntroComplete = () => {
      introDone = true;
      tryStart();
    };
    const finish = () => {
      setStarted(true);
      observer?.disconnect();
    };
    const onMotionChange = () => {
      if (motion.matches) finish();
    };
    if (motion.matches || !("IntersectionObserver" in window)) {
      if (motion.matches) finish();
      else {
        visible = true;
        tryStart();
      }
    } else {
      observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.35;
        tryStart();
      }, { threshold: 0.35 });
      observer.observe(node);
    }
    motion.addEventListener("change", onMotionChange);
    window.addEventListener("brand-intro-complete", onIntroComplete);
    return () => {
      observer?.disconnect();
      motion.removeEventListener("change", onMotionChange);
      window.removeEventListener("brand-intro-complete", onIntroComplete);
    };
  }, []);

  return (
    <section id="how-it-works" className="section-spacing scroll-mt-20 theme-section px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <SectionHeading title="Tap. Connect. Done." />
        <ol ref={timeline} className="order-timeline section-content-gap" data-started={started}>
          {steps.map((step, index) => (
            <li key={step.title} className="order-timeline-step" style={{ "--step": index } as CSSProperties}>
              <span className="order-timeline-marker text-sm font-semibold">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="order-timeline-copy">
                <h3 className="text-base font-semibold theme-text sm:text-lg">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 theme-text-secondary">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
