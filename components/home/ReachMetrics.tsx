"use client";

import { useEffect, useRef, useState } from "react";

export function ReachMetrics({ cities, businesses }: { cities: number; businesses: number }) {
  const container = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let started = false;
    let frame = 0;

    function start() {
      if (started || !visible || document.documentElement.dataset.brandIntroComplete !== "true") return;
      started = true;
      observer.disconnect();
      if (motion.matches) {
        setProgress(1);
        return;
      }
      let begin: number | undefined;
      function tick(now: number) {
        begin ??= now;
        const t = Math.min((now - begin) / 1800, 1);
        setProgress(1 - Math.pow(1 - t, 3));
        if (t < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      start();
    });
    if (motion.matches) {
      frame = requestAnimationFrame(() => setProgress(1));
    } else {
      observer.observe(node);
      window.addEventListener("brand-intro-complete", start);
    }
    function onMotionChange() {
      if (motion.matches) {
        started = true;
        observer.disconnect();
        cancelAnimationFrame(frame);
        setProgress(1);
      }
    }
    motion.addEventListener("change", onMotionChange);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("brand-intro-complete", start);
      motion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div ref={container} className="mt-6 grid gap-3 sm:grid-cols-2 lg:max-w-md">
      <ReachMetric label="Cities Reached" value={cities} progress={progress} />
      <ReachMetric label="Total Businesses" value={businesses} progress={progress} />
    </div>
  );
}

function ReachMetric({ label, value, progress }: { label: string; value: number; progress: number }) {
  return (
    <div className="rounded-md border theme-card p-4">
      <p className="grid text-2xl font-bold tabular-nums theme-text">
        <span className="invisible col-start-1 row-start-1" aria-hidden="true">{value}</span>
        <span className="col-start-1 row-start-1" aria-hidden="true">{Math.round(value * progress)}</span>
        <span className="sr-only">{value}</span>
      </p>
      <p className="mt-1 text-sm font-medium theme-text-muted">{label}</p>
    </div>
  );
}
