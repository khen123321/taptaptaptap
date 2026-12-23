"use client";

import Image from "next/image";
import { Button } from "@/components/ui/Button";
import Link from "next/link";
import {
  ArrowLeft,
  Code2,
  Cpu,
  Crown,
  ExternalLink,
  Globe2,
  Mail,
  Share2,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./ConnectTeam.css";
import {
  taptaptapTeam,
  type TeamMember,
  type TeamRoleKey,
} from "@/data/taptaptap-team";

const roleIcons: Record<TeamRoleKey, LucideIcon> = {
  founder: Crown,
  "web-developer": Code2,
  technical: Cpu,
};

const roleDescriptions: Record<TeamRoleKey, string> = {
  founder: "Vision, direction, partnerships, and business growth.",
  "web-developer": "Website experience, smart pages, and product interfaces.",
  technical: "Technical setup, operations, support, and NFC implementation.",
};

const socialLabels: Array<{
  key: keyof Pick<
    TeamMember,
    "portfolio" | "facebook" | "linkedin" | "github" | "instagram"
  >;
  label: string;
  icon: LucideIcon;
}> = [
  { key: "portfolio", label: "Portfolio", icon: Globe2 },
  { key: "facebook", label: "Facebook", icon: ExternalLink },
  { key: "linkedin", label: "LinkedIn", icon: ExternalLink },
  { key: "github", label: "GitHub", icon: ExternalLink },
  { key: "instagram", label: "Instagram", icon: ExternalLink },
];

export function ConnectTeam() {
  const [selectedRole, setSelectedRole] = useState<TeamRoleKey>("founder");
  const [direction, setDirection] = useState(1);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [shareStatus, setShareStatus] = useState("");

  useEffect(() => {
    const sync = () => {
      const member = new URLSearchParams(window.location.search).get("member");
      const role = taptaptapTeam.find(m => m.roleKey === member)?.roleKey ?? "founder";
      setSelectedRole(role);
      setShareStatus("");
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  function selectRole(role: TeamRoleKey) {
    if (role === selectedRole) return;
    setDirection(taptaptapTeam.findIndex(m => m.roleKey === role) > taptaptapTeam.findIndex(m => m.roleKey === selectedRole) ? 1 : -1);
    setSelectedRole(role);
    setShareStatus("");
    const url = new URL(window.location.href);
    url.searchParams.set("member", role);
    window.history.replaceState(null, "", url);
  }

  async function shareProfile() {
    const url = new URL("/connect/team", window.location.origin);
    url.searchParams.set("member", selectedRole);
    try {
      if (navigator.share) {
        await navigator.share({ title: selectedMember.name ?? selectedMember.roleLabel, url: url.href });
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url.href);
      setShareStatus("Profile link copied.");
    } catch {
      setShareStatus("Could not copy automatically. Copy this link: " + url.href);
    }
  }
  const selectedMember = taptaptapTeam.find((member) => member.roleKey === selectedRole) ?? taptaptapTeam[0];

  return (
    <main className="team-page theme-page storefront min-h-dvh px-4 pb-8 pt-12 sm:px-6 sm:pt-20">
      <div className="relative mx-auto w-full max-w-xl">
        <h1 className="mb-6 mt-3 text-center text-3xl font-bold theme-text sm:text-4xl">
          Meet the team
        </h1>

        <section aria-label="Select a team role">
          <div className="team-selector grid grid-cols-3 gap-2" style={{ "--active-role": taptaptapTeam.findIndex(m => m.roleKey === selectedRole) } as React.CSSProperties}>
            {taptaptapTeam.map((member) => (
              <RoleButton
                key={member.id}
                member={member}
                selected={member.roleKey === selectedRole}
                onClick={() => selectRole(member.roleKey)}
              />
            ))}
          </div>
        </section>

        <div
          onTouchStart={event => { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
          onTouchEnd={event => {
            if (!touchStart.current) return;
            const dx = event.changedTouches[0].clientX - touchStart.current.x;
            const dy = event.changedTouches[0].clientY - touchStart.current.y;
            touchStart.current = null;
            if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
            const index = taptaptapTeam.findIndex(m => m.roleKey === selectedRole);
            const next = taptaptapTeam[index + (dx < 0 ? 1 : -1)];
            if (next) selectRole(next.roleKey);
          }}
          onTouchCancel={() => { touchStart.current = null; }}
        >
          <TeamProfile key={selectedRole} member={selectedMember} direction={direction} onShare={shareProfile} />
        </div>
        <p role="status" className="text-center text-sm theme-text-secondary">{shareStatus}</p>
        <Link href="/connect" className="mx-auto mt-5 flex min-h-12 w-fit items-center gap-2 rounded-md px-3 text-sm font-semibold theme-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">
          <ArrowLeft className="size-4" aria-hidden />
          Back to TapTapTap Connect
        </Link>
      </div>
    </main>
  );
}

function RoleButton({
  member,
  selected,
  onClick,
}: {
  member: TeamMember;
  selected: boolean;
  onClick: () => void;
}) {
  const Icon = roleIcons[member.roleKey];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex min-h-12 items-center justify-center gap-1.5 rounded-md border px-1 py-2 text-center text-xs font-semibold leading-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:gap-2 sm:px-4 sm:text-sm ${
        selected
          ? "relative z-10 border-transparent text-[var(--button-primary-text)]"
          : "relative z-10 border-transparent theme-text hover:border-[var(--accent)]"
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden />
      <span className="min-w-0 whitespace-normal">{member.roleLabel}</span>
    </button>
  );
}

function TeamProfile({ member, direction, onShare }: { member: TeamMember; direction: number; onShare: () => void }) {
  const initials = getInitials(member.name);
  const links = socialLabels
    .map((item) => ({ ...item, href: member[item.key] }))
    .filter((item): item is typeof item & { href: string } => Boolean(item.href));

  return (
    <section
      key={member.roleKey}
      className="team-profile mt-8 text-center"
      style={{ "--direction": direction } as React.CSSProperties}
      aria-live="polite"
    >
      <div className="team-photo relative mx-auto flex h-52 w-52 items-center justify-center overflow-hidden rounded-lg border border-transparent bg-[var(--accent-soft)] text-[var(--accent)] sm:h-60 sm:w-60">
        {member.photo ? (
          <Image
            src={member.photo}
            alt={member.name ? `${member.name} profile photo` : `${member.roleLabel} profile photo`}
            width={176}
            height={176}
            className={`h-full w-full object-cover ${member.photoClassName ?? ""}`}
            style={member.photoObjectPosition ? { objectPosition: member.photoObjectPosition } : undefined}
          />
        ) : initials ? (
          <span className="text-3xl font-bold">{initials}</span>
        ) : (
          <UserRound className="h-12 w-12" aria-hidden />
        )}
        <svg className="team-photo-border pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" aria-hidden>
          <rect x="1" y="1" width="98" height="98" rx="5" pathLength="1" />
        </svg>
      </div>

      <h2 className="team-name mt-5 text-balance text-2xl font-bold theme-text">
        {member.name ?? member.roleLabel}
      </h2>
      <p className="team-description mx-auto mt-2 max-w-md text-balance text-sm leading-6 theme-text-secondary">
        {member.description ?? roleDescriptions[member.roleKey]}
      </p>

        <div className="team-contacts mx-auto mt-6 flex max-w-sm flex-col justify-center gap-3">
          {member.email ? (
            <Button href={`mailto:${member.email}`} className="w-full">
              <Mail className="size-4" aria-hidden />
              Email
            </Button>
          ) : null}
          {links.map((link) => (
            <Button
              key={link.key}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${link.label}, opens in a new tab`}
              variant={member.email ? "secondary" : "primary"}
              className="w-full"
            >
              <link.icon className="size-4" aria-hidden />
              {link.label}
            </Button>
          ))}
          <Button variant="secondary" className="w-full" onClick={onShare}>
            <Share2 className="size-4" aria-hidden />
            Share Profile
          </Button>
        </div>
    </section>
  );
}

function getInitials(name?: string) {
  if (!name) return "";

  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}
