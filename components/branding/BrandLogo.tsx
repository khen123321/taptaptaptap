import Image from "next/image";

export function BrandLogo({ className = "", sizes = "48px", priority = false, alt = "TapTapTap", darkOnly = false, lightOnly = false }: {
  className?: string; sizes?: string; priority?: boolean; alt?: string; darkOnly?: boolean; lightOnly?: boolean;
}) {
  if (lightOnly) return <span className={`brand-logo brand-logo-fixed-light ${className}`}>
    <Image src="/images/branding/taptaptap-logo-light-transparent.webp" alt={alt} fill sizes={sizes}
      priority={priority} className="brand-logo-image" />
  </span>;
  if (darkOnly) return <span className={`brand-logo ${className}`}>
    <Image src="/images/branding/taptaptap-logo-dark-transparent.webp" alt={alt} fill sizes={sizes}
      priority={priority} className="brand-logo-image brand-logo-dark" />
  </span>;
  return <span className={`brand-logo brand-logo-theme ${className}`}>
    <Image src="/images/branding/taptaptap-logo-light-transparent.webp" alt={alt} fill sizes={sizes}
      priority={priority} className="brand-logo-image brand-logo-light" />
    <Image src="/images/branding/taptaptap-logo-dark-transparent.webp" alt="" fill sizes={sizes}
      priority={priority} className="brand-logo-image brand-logo-dark" />
  </span>;
}
