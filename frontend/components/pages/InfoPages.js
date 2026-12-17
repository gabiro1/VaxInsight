import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { SiteFooter } from "../site/SiteFooter";
import { SiteHeader } from "../site/SiteHeader";

function PublicInfoLayout({ children }) {
  return (
    <>
      <SiteHeader />
      <main className="pageTopSpace">{children}</main>
      <SiteFooter />
    </>
  );
}

export function WhyVaxInfoPage() {
  return (
    <PublicInfoLayout>
      <section className="publicPageHeader">
        <div className="container splitGrid">
          <div>
            <p className="sectionLabel">Why VaxInfo</p>
            <h1 className="sectionHeading">The work starts with listening.</h1>
            <p className="sectionIntro">
              VaxInfo keeps people, context, and approved information in the
              same conversation without turning uncertainty into a diagnosis.
            </p>
            <Link className="textLink" href="/how-it-works">
              See how it works <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="principleList">
            <article className="principleCard">
              <span className="principleNumber">01</span>
              <div><h2 className="principleTitle">Listen without flattening</h2><p className="principleText">Capture the words and context behind a vaccine-related conversation before choosing what to do next.</p></div>
            </article>
            <article className="principleCard">
              <span className="principleNumber">02</span>
              <div><h2 className="principleTitle">Explain without overclaiming</h2><p className="principleText">Keep model associations visible as research support, never as a diagnosis or a shortcut to certainty.</p></div>
            </article>
            <article className="principleCard">
              <span className="principleNumber">03</span>
              <div><h2 className="principleTitle">Share with care</h2><p className="principleText">Only approved public messages leave the review space, while internal evidence stays protected.</p></div>
            </article>
          </div>
        </div>
      </section>
    </PublicInfoLayout>
  );
}

export function HowItWorksPage() {
  return (
    <PublicInfoLayout>
      <section className="workflowSection publicWorkflowPage">
        <div className="container workflowLayout">
          <div>
            <p className="sectionLabel">How it works</p>
            <h1 className="sectionHeading">From a real question to a more useful next step.</h1>
            <p className="sectionIntro">Every part of the system has a clear place, a clear owner, and a clear boundary.</p>
          </div>
          <div className="workflowList">
            <article className="workflowRow"><span className="workflowStep">Capture</span><div><h2 className="workflowTitle">Bring the conversation</h2><p className="workflowText">Community members and CHWs record what was heard without losing the voice of the person who asked.</p></div></article>
            <article className="workflowRow"><span className="workflowStep">Review</span><div><h2 className="workflowTitle">Review with context</h2><p className="workflowText">Assigned health experts review the narrative, evidence, and possible public wording inside a protected workspace.</p></div></article>
            <article className="workflowRow"><span className="workflowStep">Share</span><div><h2 className="workflowTitle">Return clarity</h2><p className="workflowText">Approved public messages and source-backed resources become easier to find for the next conversation.</p></div></article>
          </div>
        </div>
      </section>
    </PublicInfoLayout>
  );
}
