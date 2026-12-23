import Image from "next/image";
import { CheckCircle2, Link2, Nfc, Settings2, ShoppingBag } from "lucide-react";
import { ResellerCTA } from "@/components/home/ResellerCTA";
import { Button } from "@/components/ui/Button";

const reassurance = [
  { label: "No App Needed", icon: CheckCircle2 },
  { label: "Just Tap and Open", icon: Settings2 },
  { label: "Works with your business link", icon: Link2 },
];

export function Hero() {
  const showcase = (
    <span className="hero-showcase relative block">
    <span className="hero-dark-aura pointer-events-none absolute inset-0" aria-hidden="true" />
    <Image
      src="/images/taptaptap-hero.webp"
      alt="TapTapTap NFC product showcase"
      width={1254}
      height={1254}
      priority
      sizes="(min-width: 1024px) 46vw, (min-width: 640px) 520px, 100vw"
      className="hero-showcase-light h-auto w-full object-contain"
      style={{
        maskImage: "linear-gradient(to right, transparent, black 6%, black 94%, transparent), linear-gradient(to bottom, transparent, black 6%, black 94%, transparent)",
        maskComposite: "intersect",
      }}
    />
    <Image
      src="/images/taptaptap-hero-dark.webp"
      alt="TapTapTap NFC product showcase"
      width={1254}
      height={1254}
      priority
      sizes="(min-width: 1024px) 46vw, (min-width: 640px) 520px, 100vw"
      className="hero-showcase-dark absolute inset-0 h-full w-full object-contain"
    />
    </span>
  );
  return (
    <section
      id="home"
      className="relative flex flex-1 flex-col justify-center overflow-hidden theme-section px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="absolute inset-0 theme-hero-glow" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-9 lg:grid-cols-[1fr_0.92fr] lg:gap-12">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold theme-accent-bg sm:mb-5">
            <Nfc className="h-4 w-4" aria-hidden />
            Smart NFC Solutions
          </p>
          <h1 className="max-w-3xl text-[2.625rem] font-extrabold leading-[1.06] theme-text sm:text-5xl lg:text-6xl">
            One <span className="theme-accent">Tap</span>.
            <br />
            Instant Connection.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 theme-text-secondary sm:mt-6 sm:text-xl sm:leading-8">
            Let customers instantly review, follow, order, or connect with your
            business — with just one tap.
          </p>
          <div className="relative mx-auto w-full max-w-[520px] lg:hidden">{showcase}</div>
          <div className="mt-7 flex max-w-xl flex-col gap-3 sm:mt-8">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                href="/products"
                className="hero-cta-primary w-full sm:w-auto"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden />
                Get Your TapTapTap
              </Button>
              <Button
                href="/customize"
                variant="secondary"
                className="custom-design-cta w-full sm:w-auto"
              >
                Create Custom Design
              </Button>
            </div>
            <ResellerCTA analyticsSource="hero" className="hero-cta-tertiary w-full sm:w-auto sm:self-start" />
          </div>
          <div className="mt-6 grid gap-2 text-sm theme-text-secondary min-[430px]:grid-cols-2 sm:mt-7 sm:flex sm:flex-wrap sm:gap-3">
            {reassurance.map(({ label, icon: Icon }) => (
              <span key={label} className="inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 theme-border bg-[var(--surface-secondary)] sm:min-h-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
                <Icon className="h-4 w-4 theme-accent" aria-hidden />
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="relative mx-auto hidden w-full max-w-[520px] lg:block lg:max-w-[620px]">
          {showcase}
        </div>
      </div>
    </section>
  );
}
