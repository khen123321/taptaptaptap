"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Hand, MapPin, X } from "lucide-react";
import type { FeaturedBusiness } from "@/lib/featured-businesses";
import { CroppedLogo } from "@/components/ui/CroppedLogo";
import { buildNetwork, NODE_SIZE, trimEdge } from "./featured-network-layout";
import "./FeaturedBusinessNetwork.css";

type Partner = FeaturedBusiness & { logoUrl: string };
type Camera = { x: number; y: number; scale: number };
type Pointer = { x: number; y: number; startX: number; startY: number; time: number };
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const focusSize = () => window.matchMedia("(max-width: 640px)").matches ? 160 : 220;

export function FeaturedBusinessNetwork({ partners }: { partners: Partner[] }) {
  const network = useMemo(() => buildNetwork(partners.length), [partners.length]);
  const edges = useMemo(() => network.edges.map(edge => ({ ...trimEdge(edge), direct: edge.direct })), [network]);
  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera>({ x: 0, y: 0, scale: 1 });
  const fit = useRef(1);
  const frame = useRef<number | null>(null);
  const pointers = useRef(new Map<number, Pointer>());
  const dragged = useRef(false);
  const selectedRef = useRef(-1);
  const [selected, setSelected] = useState(-1);
  const [interacting, setInteracting] = useState(false);
  const [showSwipeTutorial, setShowSwipeTutorial] = useState(false);
  const tutorialSeen = useRef(false);
  const active = partners[selected];

  const paint = useCallback((value: Camera) => {
    camera.current = value;
    if (world.current) world.current.style.visibility = "visible";
    if (world.current) world.current.style.transform =
      `translate3d(${value.x}px, ${value.y}px, 0) scale(${value.scale})`;
  }, []);

  const cancel = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  const animate = useCallback((target: Camera) => {
    cancel();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { paint(target); return; }
    const from = { ...camera.current };
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 760);
      const ease = t < .5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2;
      paint({
        x: from.x + (target.x - from.x) * ease,
        y: from.y + (target.y - from.y) * ease,
        scale: from.scale + (target.scale - from.scale) * ease,
      });
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else frame.current = null;
    };
    frame.current = requestAnimationFrame(tick);
  }, [cancel, paint]);

  const select = useCallback((index: number) => {
    if (!partners.length) return;
    const next = (index + partners.length) % partners.length;
    const point = network.points[next];
    selectedRef.current = next;
    setSelected(next);
    if (!tutorialSeen.current) {
      tutorialSeen.current = true;
      setShowSwipeTutorial(true);
    }
    const scale = focusSize() / NODE_SIZE;
    animate({ x: -point.x * scale, y: -point.y * scale - focusSize() * .4, scale });
  }, [partners.length, network, animate]);

  const reset = useCallback(() => {
    selectedRef.current = -1;
    setSelected(-1);
    animate({ x: 0, y: 0, scale: fit.current });
  }, [animate]);

  const zoom = useCallback((factor: number, anchorX = 0, anchorY = 0, smooth = true) => {
    const current = camera.current;
    const scale = clamp(current.scale * factor, fit.current * .8, 4);
    const ratio = scale / current.scale;
    const target = { x: anchorX - (anchorX - current.x) * ratio,
      y: anchorY - (anchorY - current.y) * ratio, scale };
    if (smooth) animate(target);
    else { cancel(); paint(target); }
  }, [animate, cancel, paint]);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const resize = () => {
      const bounds = el.getBoundingClientRect();
      fit.current = Math.min(
        bounds.width / (network.extentX * 2 + 36),
        bounds.height / (network.extentY * 2 + 36),
      );
      cancel();
      const index = selectedRef.current;
      if (index >= 0 && network.points[index]) {
        const p = network.points[index];
        const size = focusSize();
        const scale = size / NODE_SIZE;
        paint({ x: -p.x * scale, y: -p.y * scale - size * .4, scale });
      } else paint({ x: 0, y: 0, scale: fit.current });
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      zoom(Math.exp(-event.deltaY * .008), event.clientX - rect.left - rect.width / 2,
        event.clientY - rect.top - rect.height / 2, false);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { observer.disconnect(); el.removeEventListener("wheel", wheel); cancel(); };
  }, [network, cancel, paint, zoom]);

  function pointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    cancel();
    if (!pointers.current.size) dragged.current = false;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY, time: performance.now() });
    (event.target as Element).setPointerCapture(event.pointerId);
  }

  function pointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const p = pointers.current.get(event.pointerId);
    if (!p) return;
    const all = [...pointers.current.values()];
    if (all.length >= 2) {
      dragged.current = true;
      setInteracting(true);
      const other = all.find(item => item !== p)!;
      const before = Math.hypot(p.x - other.x, p.y - other.y);
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      const rect = viewport.current!.getBoundingClientRect();
      if (before > 0 && after > 0) {
        const oldMidX = (p.x + other.x) / 2 - rect.left - rect.width / 2;
        const oldMidY = (p.y + other.y) / 2 - rect.top - rect.height / 2;
        zoom(after / before, oldMidX, oldMidY, false);
        paint({ ...camera.current, x: camera.current.x + (event.clientX - p.x) / 2,
          y: camera.current.y + (event.clientY - p.y) / 2 });
      }
    } else if (dragged.current || Math.hypot(event.clientX - p.startX, event.clientY - p.startY) > 6) {
      dragged.current = true;
      setInteracting(true);
      paint({ ...camera.current, x: camera.current.x + event.clientX - p.x,
        y: camera.current.y + event.clientY - p.y });
    }
    p.x = event.clientX;
    p.y = event.clientY;
  }

  function pointerEnd(event: React.PointerEvent<HTMLDivElement>, canceled = false) {
    const p = pointers.current.get(event.pointerId);
    if (!p) return;
    const dx = event.clientX - p.startX;
    const dy = event.clientY - p.startY;
    // Horizontal touch swipes and mouse drags move between selected businesses.
    if (!canceled && pointers.current.size === 1 && selectedRef.current >= 0 &&
      Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      setShowSwipeTutorial(false);
      select(selectedRef.current + (dx < 0 ? 1 : -1));
    }
    pointers.current.delete(event.pointerId);
    if (!pointers.current.size) setInteracting(false);
  }

  return (
    <section className="section-spacing theme-section px-4 sm:px-6 lg:px-8" aria-labelledby="featured-network-title">
      <div className="network-shell mx-auto max-w-7xl">
        <h2 id="featured-network-title" className="text-center text-3xl font-bold theme-text">Featured Business Network</h2>
        <p className="network-instructions">Explore the network. Drag to move, pinch to zoom, or select a business.</p>
        <div ref={viewport} className={`network-viewport${interacting ? " is-dragging" : ""}`}
          role="region" aria-label="Featured business network" tabIndex={0}
          onPointerDown={pointerDown} onPointerMove={pointerMove}
          onPointerUp={event => pointerEnd(event)} onPointerCancel={event => pointerEnd(event, true)}
          onLostPointerCapture={event => pointerEnd(event, true)}
          onKeyDown={event => {
            if (event.key === "Escape") reset();
            if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
              event.preventDefault();
              select(selectedRef.current < 0 ? 0 : selectedRef.current + (event.key === "ArrowRight" ? 1 : -1));
            }
          }}>
          <div ref={world} className={`network-world${active ? " has-selection" : ""}`}>
            <svg className="network-edges" aria-hidden="true">
              {edges.map(({ x1, y1, x2, y2, direct }, i) => <g key={i}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} className={direct ? "network-edge direct" : "network-edge"} />
                <line x1={x1} y1={y1} x2={x2} y2={y2} pathLength="100"
                  className="network-pulse" style={{ animationDelay: `${-(i * .17 % 4.8)}s` }} />
              </g>)}
            </svg>
            <div className="network-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="network-logo-light" src="/images/branding/taptaptap-logo-light-transparent.webp" alt="TapTapTap" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="network-logo-dark" src="/images/branding/taptaptap-logo-dark-transparent.webp" alt="" />
            </div>
            {partners.map((partner, i) => <button key={partner.id} type="button"
              className={`network-node${selected === i ? " is-selected" : ""}`}
              style={{ left: `${network.points[i].x.toFixed(3)}px`, top: `${network.points[i].y.toFixed(3)}px`, width: `${NODE_SIZE}px`, height: `${NODE_SIZE}px` }}
              aria-label={partner.name} aria-pressed={selected === i}
              onClick={event => { if (dragged.current && event.detail !== 0) return; select(i); }}>
              <CroppedLogo src={partner.logoUrl} crop={partner.logo_crop ?? undefined} />
            </button>)}
          </div>
          {showSwipeTutorial && selected >= 0 && <div className="network-swipe-tutorial" aria-hidden="true">
            <ChevronLeft size={15} /><Hand size={20} /><ChevronRight className="network-tutorial-arrow" size={15} />
            <span>Swipe or drag to explore</span>
          </div>}
          {active && <article className="network-selected-details" key={active.id}>
            <button className="network-card-close" type="button" aria-label="Close business details" onClick={reset}><X size={16} /></button>
            <div className="network-card-content">
              <h3 className="theme-text">{active.name}</h3>
              <p className="theme-text-muted"><MapPin size={15} aria-hidden="true" /> {active.location}</p>
              {active.website_url && <a className="theme-accent" href={active.website_url} target="_blank" rel="noopener noreferrer">Visit website or social page ↗</a>}
            </div>
          </article>}
        </div>
      </div>
    </section>
  );
}
