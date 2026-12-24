import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import Script from "next/script";
import { AnalyticsTracker } from "@/components/analytics/AnalyticsTracker";
import { ThemeInitializer } from "@/components/theme/ThemeInitializer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://taptaptap.ph"),
  title: "TapTapTap | Smart NFC Products",
  description:
    "Ready-to-use NFC products for reviews, social media, menus, websites, business cards, and custom business solutions.",
  openGraph: {
    title: "TapTapTap | Smart NFC Products",
    description:
      "Ready-to-use NFC products for reviews, social media, menus, websites, business cards, and custom business solutions.",
    type: "website",
    images: [
      {
        url: "/images/branding/taptaptap-logo-light-transparent.webp",
        width: 512,
        height: 512,
        alt: "TapTapTap logo",
      },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Script id="initial-theme" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: `
          (function () {
            var theme;
            try { theme = localStorage.getItem("taptaptap-theme"); } catch (_) {}
            if (theme !== "dark" && theme !== "light") {
              try {
                var match = document.cookie.match(/(?:^|; )taptaptap-theme=(light|dark)(?:;|$)/);
                theme = match && match[1];
              } catch (_) {}
            }
            document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light";
          })();
        ` }} />
        <ThemeInitializer />
        <Suspense fallback={null}>
          <AnalyticsTracker />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
