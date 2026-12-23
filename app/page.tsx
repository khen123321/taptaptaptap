import { BrandIntro } from "@/components/home/BrandIntro";
import { BusinessUses } from "@/components/home/BusinessUses";
import { ContactSection } from "@/components/home/ContactSection";
import { CustomOrderCTA } from "@/components/home/CustomOrderCTA";
import { FAQ } from "@/components/home/FAQ";
import { FinalCTA } from "@/components/home/FinalCTA";
import { FeaturedBusinessSection } from "@/components/home/FeaturedBusinessSection";
import { Hero } from "@/components/home/Hero";
import { HowItWorks } from "@/components/home/HowItWorks";
import { IntroSection } from "@/components/home/IntroSection";
import { MissionVisionSection } from "@/components/home/MissionVisionSection";
import { PhilippinesReach } from "@/components/home/PhilippinesReach";
import { ProductsSection } from "@/components/home/ProductsSection";
import { TrustBar } from "@/components/home/TrustBar";
import { WhyTapTapTap } from "@/components/home/WhyTapTapTap";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <div className="min-h-screen theme-page storefront homepage">
      <Navbar />
      <main>
        <BrandIntro />
        <div className="flex min-h-svh flex-col pt-18 sm:pt-20">
          <Hero />
          <TrustBar />
        </div>
        <IntroSection />
        <ProductsSection />
        <HowItWorks />
        <WhyTapTapTap />
        <BusinessUses />
        <PhilippinesReach />
        <FeaturedBusinessSection />
        <MissionVisionSection />
        <CustomOrderCTA />
        <FAQ />
        <FinalCTA />
        <ContactSection />
      </main>
      <Footer />
    </div>
  );
}
