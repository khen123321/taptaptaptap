"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, ChevronRight, Globe2, Mail, MessageCircle, PackageCheck, Sparkles, ThumbsUp, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

const email = "taptaptap.official@outlook.com";
const facebookUrl = "https://www.facebook.com/profile.php?id=61592859069891";
type ConnectAction = { href: string; label: string; description: string; icon: LucideIcon; external?: boolean; mail?: boolean; featured?: boolean };
type ConnectGroup = { key: "contact"; label: string; description: string; icon: LucideIcon };
const mainHighlights = [
  { label: "Google Reviews", icon: BadgeCheck },
  { label: "Facebook Follow", icon: ThumbsUp },
  { label: "Custom Links", icon: Sparkles },
  { label: "Business Profiles", icon: PackageCheck },
];

export function ConnectHub() {
  const [contactOpen, setContactOpen] = useState(false);
  const contactButton = useRef<HTMLButtonElement>(null);
  return (
    <main className="theme-page relative min-h-dvh overflow-hidden px-4 py-3 sm:px-6 sm:py-5">
      <div className="connect-ambient" aria-hidden>
        <span className="connect-ambient-layer connect-ambient-layer-one" />
        <span className="connect-ambient-layer connect-ambient-layer-two" />
        <span className="connect-ambient-layer connect-ambient-layer-three" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col">
        <header className="flex items-center justify-between gap-3 py-1">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
            aria-label="Go to TapTapTap homepage"
          >
            <span className="brand-logo brand-logo-theme h-11 w-11 sm:h-12 sm:w-12">
              <Image
                src="/images/branding/taptaptap-logo-light.jpg"
                alt="TapTapTap"
                fill
                sizes="48px"
                priority
                className="brand-logo-image brand-logo-light"
              />
              <Image
                src="/images/branding/taptaptap-logo-dark.jpg"
                alt="TapTapTap"
                fill
                sizes="48px"
                priority
                className="brand-logo-image brand-logo-dark"
              />
            </span>
            <span className="text-base font-bold theme-text">TapTapTap</span>
          </Link>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.18em] theme-text-secondary">
            Connect
          </span>
        </header>

        <section className="mt-2 rounded-[1.75rem] border theme-border bg-[var(--surface)] p-4 shadow-[var(--shadow-soft)] sm:mt-3 sm:p-5">
          <div className="flex flex-col items-center text-center">
            <div className="relative h-18 w-18 overflow-hidden rounded-2xl border theme-border bg-white shadow-[0_18px_42px_rgba(0,168,192,0.16)] sm:h-20 sm:w-20">
              <Image
                src="/images/branding/taptaptap-logo-light.jpg"
                alt=""
                fill
                sizes="80px"
                priority
                className="object-contain p-2"
              />
            </div>
            <p className="mt-4 text-[0.68rem] font-semibold uppercase tracking-[0.24em] theme-accent">
              Official TapTapTap NFC destination
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight theme-text sm:text-4xl">
              TapTapTap Connect
            </h1>
            <p className="mt-2 max-w-sm text-sm leading-6 theme-text-secondary sm:text-base">
              Quick access to TapTapTap products, custom designs, contact details, and business links in one tap.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {mainHighlights.map((highlight) => (
              <div
                key={highlight.label}
                className="flex min-h-12 items-center gap-2 rounded-2xl border theme-border bg-[var(--surface-secondary)] px-3 py-2"
              >
                <highlight.icon
                  className="h-4 w-4 shrink-0 text-[var(--accent)]"
                  aria-hidden
                />
                <span className="text-xs font-bold leading-4 theme-text">
                  {highlight.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        <nav className="mt-4 grid gap-3" aria-label="TapTapTap Connect actions">
              <MainActionLink href="/" label="Website & Services" description="Open the main TapTapTap website." icon={Globe2} />
              <GroupButton buttonRef={contactButton} group={{ key: "contact", label: "Contact TapTapTap", description: "Official email and Facebook contact options.", icon: MessageCircle }} onClick={() => setContactOpen(true)} />
              <ActionLink
                action={{
                  href: "/connect/team",
                  label: "Meet the Team",
                  description: "Meet the people helping build TapTapTap.",
                  icon: Users,
                  featured: true,
                }}
              />
        </nav>

        <p className="mx-auto mt-5 max-w-sm text-center text-xs leading-5 theme-text-muted">
          Built for customers who discover TapTapTap through an NFC card or QR code.
        </p>

        <footer className="mt-auto pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-8 text-center text-xs theme-text-muted">
          <p>Official TapTapTap public connect page.</p>
        </footer>
      </div>

      {contactOpen && (
        <Modal
          titleId="connect-contact-title"
          closeLabel="Close contact options"
          className="max-w-md p-5 sm:p-6"
          onClose={() => {
            setContactOpen(false);
            contactButton.current?.focus();
          }}
        >
          <h2 id="connect-contact-title" className="-mt-10 pr-12 text-xl font-bold theme-text">
            Contact TapTapTap
          </h2>
          <div className="mt-6 grid gap-3">
            <Button href={`mailto:${email}?subject=${encodeURIComponent("TapTapTap Inquiry")}`} variant="secondary" className="break-all">
              <Mail className="size-4 shrink-0 theme-accent" aria-hidden />
              {email}
            </Button>
            <Button
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Message on Facebook, opens in a new tab"
              variant="secondary"
            >
              Message on Facebook
              <ArrowUpRight className="size-4 theme-accent" aria-hidden />
            </Button>
          </div>
        </Modal>
      )}
    </main>
  );
}

function MainActionLink({
  href,
  label,
  description,
  icon: Icon,
}: {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-[72px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition theme-border bg-[var(--surface)] theme-text hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-0.5 block text-xs leading-5 theme-text-secondary">
          {description}
        </span>
      </span>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-[var(--accent)] transition group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

function GroupButton({
  buttonRef,
  group,
  onClick,
}: {
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  group: ConnectGroup;
  onClick: () => void;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      className="group flex min-h-[72px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition theme-border bg-[var(--surface)] theme-text hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
        <group.icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{group.label}</span>
        <span className="mt-0.5 block text-xs leading-5 theme-text-secondary">
          {group.description}
        </span>
      </span>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-[var(--accent)] transition group-hover:translate-x-0.5"
        aria-hidden
      />
    </button>
  );
}


function ActionLink({
  action,
  compact = false,
}: {
  action: ConnectAction;
  compact?: boolean;
}) {
  const className = `group flex ${
    compact ? "min-h-[60px]" : "min-h-[68px]"
  } items-center gap-3 rounded-2xl border px-4 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
    action.featured
      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--button-primary-text)] shadow-[0_18px_35px_rgba(0,168,192,0.22)] hover:bg-[var(--accent-hover)]"
      : "theme-border bg-[var(--surface)] theme-text hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
  }`;

  const content = (
    <>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
          action.featured
            ? "bg-white/20 text-[var(--button-primary-text)]"
            : "bg-[var(--accent-soft)] text-[var(--accent)]"
        }`}
      >
        <action.icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{action.label}</span>
        <span
          className={`mt-0.5 block text-xs leading-5 ${
            action.featured ? "text-black/70" : "theme-text-secondary"
          }`}
        >
          {action.description}
        </span>
      </span>
      <ArrowUpRight
        className={`h-4 w-4 shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
          action.featured ? "text-[var(--button-primary-text)]" : "text-[var(--accent)]"
        }`}
        aria-hidden
      />
    </>
  );

  if (action.external) {
    return (
      <a
        href={action.href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        aria-label={`${action.label}, opens Facebook in a new tab`}
      >
        {content}
      </a>
    );
  }

  if (action.mail) {
    return (
      <a href={action.href} className={className}>
        {content}
      </a>
    );
  }

  return (
    <Link href={action.href} className={className}>
      {content}
    </Link>
  );
}
