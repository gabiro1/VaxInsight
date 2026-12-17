import { Hero } from "../components/landing/Hero";
import { LandingSections } from "../components/landing/LandingSections";
import { SiteFooter } from "../components/site/SiteFooter";
import { SiteHeader } from "../components/site/SiteHeader";

export default function LandingPage() {
  return (
    <>
      <a className="skipLink" href="#main-content">Skip to content</a>
      <SiteHeader />
      <main id="main-content">
        <Hero />
        <LandingSections />
      </main>
      <SiteFooter />
    </>
  );
}
