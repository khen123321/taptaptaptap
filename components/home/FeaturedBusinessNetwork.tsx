"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import type { FeaturedBusiness } from "@/lib/featured-businesses";
import { CroppedLogo } from "@/components/ui/CroppedLogo";
import "./FeaturedBusinessNetwork.css";

type Partner = FeaturedBusiness & { logoUrl: string };
type Point = { x: number; y: number };

// Outline of the printed card in the square logo assets, in network coordinates.
const logoOutline: Point[] = [
  { x: 39.5, y: 45.1 }, { x: 40.7, y: 44.7 },
  { x: 58.3, y: 42.8 }, { x: 60, y: 43.6 },
  { x: 60.8, y: 53.1 }, { x: 59.7, y: 54.1 },
  { x: 42.1, y: 56.2 }, { x: 40.4, y: 55.3 },
];

function getConnectionEnd(p: Point, nodeSize: number) {
  const dx = p.x - 50;
  const dy = p.y - 50;
  const distance = Math.hypot(dx, dy);
  const ux = dx / distance;
  const uy = dy / distance;

  let start = Infinity;
  for (let i = 0; i < logoOutline.length; i++) {
    const a = logoOutline[i];
    const b = logoOutline[(i + 1) % logoOutline.length];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const cross = ux * ey - uy * ex;
    if (Math.abs(cross) < 1e-9) continue;
    const ax = a.x - 50;
    const ay = a.y - 50;
    const t = (ax * ey - ay * ex) / cross;
    const segment = (ax * uy - ay * ux) / cross;
    if (t >= 0 && segment >= 0 && segment <= 1) start = Math.min(start, t);
  }
  const end = nodeSize / 2;
  return {
    x1: 50 + ux * start, y1: 50 + uy * start,
    x2: p.x - ux * end, y2: p.y - uy * end,
  };
}

function getPositions(count: number) {
  const points: { x: number; y: number }[] = [];
  const ringCount = count <= 6 ? 1 : 1 + Math.ceil((count - 4) / 8);
  let remaining = count;
  let ring = 0;
  while (remaining > 0) {
    const size = Math.min(remaining, ring === 0 ? (count <= 6 ? 6 : 4) : 8);
    const radius = count <= 6 ? 35 : 23 + ring * (19 / Math.max(1, ringCount - 1));
    for (let i = 0; i < size; i++) {
      const angle = (-35 + ring * 24 + i * 360 / size + (i % 2 ? 5 : -4)) * Math.PI / 180;
      points.push({ x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) });
    }
    remaining -= size;
    ring++;
  }
  return points;
}

export function FeaturedBusinessNetwork({ partners }: { partners: Partner[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const positions = getPositions(partners.length);
  const rings = partners.length <= 6 ? 0 : 1 + Math.ceil((partners.length - 4) / 8);
  const nodeSize = partners.length <= 6 ? 18 : Math.min(15, 20 / rings);
  const activeIndex = partners.findIndex(p => p.id === selected);
  const active = partners[activeIndex];
  const point = positions[activeIndex];

  function close() {
    setSelected(null);
    setPinned(null);
  }

  return (
    <section className="section-spacing theme-section px-4 sm:px-6 lg:px-8" aria-labelledby="featured-network-title">
      <div className="mx-auto max-w-5xl">
        <h2 id="featured-network-title" className="text-center text-3xl font-bold theme-text">Featured Business Network</h2>
        <div className="business-network" style={{ maxWidth: 560 + rings * 140, "--node-size": `${nodeSize}%` } as React.CSSProperties}
          onMouseLeave={() => { if (!pinned) setSelected(null); }}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget) && !pinned) setSelected(null); }}
          onKeyDown={event => { if (event.key === "Escape") close(); }}>
          <svg className="business-network-lines" viewBox="0 0 100 100" aria-hidden="true">
            {positions.map((p, i) => {
              const endpoints = getConnectionEnd(p, nodeSize);
              return <g key={partners[i].id}>
                <line {...endpoints} className="business-network-line" />
                <line {...endpoints} pathLength="100" className="business-network-pulse"
                  style={{ animationDelay: `${i * 0.3}s` }} />
              </g>;
            })}
          </svg>
          <div className="business-network-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="business-network-logo-light" src="/images/branding/taptaptap-logo-light-transparent.webp" alt="TapTapTap" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="business-network-logo-dark" src="/images/branding/taptaptap-logo-dark-transparent.webp" alt="" />
          </div>
          {partners.map((p, i) => <button key={p.id} type="button" className="business-network-node"
            style={{ left: `${positions[i].x}%`, top: `${positions[i].y}%`, animationDelay: `${i * 45}ms` }}
            aria-label={p.name} aria-expanded={selected === p.id} aria-controls={selected === p.id ? "business-network-details" : undefined}
            onMouseEnter={() => { if (!pinned) setSelected(p.id); }}
            onFocus={() => { if (!pinned) setSelected(p.id); }}
            onClick={() => { if (pinned === p.id) close(); else { setPinned(p.id); setSelected(p.id); } }}>
            <CroppedLogo src={p.logoUrl} crop={p.logo_crop ?? undefined} />
          </button>)}
          {active && point && <div id="business-network-details" className="business-network-popover"
            style={{ left: `clamp(12%, ${point.x}%, 88%)`, top: `clamp(14%, ${point.y}%, 86%)` }}>
            <div className="business-network-popover-heading">
              <div className="business-network-popover-logo">
                <CroppedLogo src={active.logoUrl} crop={active.logo_crop ?? undefined} />
              </div>
              <h3 className="font-semibold theme-text">{active.name}</h3>
            </div>
            <p className="business-network-popover-location text-sm theme-text-muted">
              <MapPin aria-hidden="true" />
              <span>{active.location}</span>
            </p>
            {active.website_url && <a className="business-network-popover-link text-sm font-semibold theme-accent" href={active.website_url}
              target="_blank" rel="noopener noreferrer">Visit website or social page <span aria-hidden="true">↗</span></a>}
          </div>}
        </div>
      </div>
    </section>
  );
}
