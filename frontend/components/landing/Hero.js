import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { HeroMotion } from "../motion/HeroMotion";
import { ScrollCue } from "../motion/ScrollCue";

export function Hero() {
  return (
    <section className="heroSection" aria-labelledby="hero-title">
      <div className="heroBackdrop" aria-hidden="true">
        <div className="heroGrid" />
      </div>
      <HeroMotion>
        <div className="heroContent">
          <div className="heroGridLayout">
            <div className="heroCopy">
              <p className="eyebrow">VaxInfo / a calmer health conversation</p>
              <h1 id="hero-title" className="heroTitle">
                Better questions.
                <span>Clearer care.</span>
              </h1>
              <p className="heroDescription">
                Bring the real question into the room. VaxInfo connects community
                context, trusted information, and human review without rushing to
                certainty.
              </p>
              <div className="buttonRow heroButtons">
                <Link className="primaryButton" href="/auth">
                  Start a conversation
                  <ArrowRight className="buttonIcon" aria-hidden="true" />
                </Link>
                <Link className="darkButton" href="/resources">
                  Explore trusted information
                </Link>
              </div>
              <div className="heroMeta" aria-label="VaxInfo principles">
                <div className="heroMetaItem">
                  <span className="heroMetaDot" aria-hidden="true" />
                  <span>Context before certainty</span>
                </div>
                <div className="heroMetaItem">
                  <span className="heroMetaDot" aria-hidden="true" />
                  <span>Human review stays visible</span>
                </div>
              </div>
            </div>
            <div className="heroVisual">
              <div className="heroImageFrame">
                <img
                  className="heroImage"
                  src="/images/welcome-clinic-hero.jpg"
                  alt="Two people sharing a focused conversation around a laptop"
                  width="1200"
                  height="1500"
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
              <p className="heroImageCaption"><span>Field notes</span>Community health context, handled with care.</p>
            </div>
          </div>
        </div>
      </HeroMotion>
      <ScrollCue targetId="why" />
    </section>
  );
}
