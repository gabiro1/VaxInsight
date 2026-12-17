import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import { faqItems, roles } from "../../lib/data";
import { Reveal, Stagger, StaggerItem } from "../motion/Reveal";
import { Icon } from "../icons/Icon";

export function LandingSections() {
  return (
    <>
      <section id="why" className="section">
        <div className="container splitGrid">
          <Reveal className="stickyIntro">
            <p className="sectionLabel">Why it exists</p>
            <h2 className="sectionHeading">
              The work starts with <em>listening.</em>
            </h2>
            <p className="sectionIntro">
              VaxInfo is designed for the space between a question and a
              responsible response. It keeps people, context, and approved
              information in the same conversation.
            </p>
            <Link className="textLink" href="/resources">
              Explore the library <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </Reveal>
          <Stagger className="principleList">
            <StaggerItem className="principleCard">
              <span className="principleNumber">01</span>
              <div>
                <h3 className="principleTitle">Listen without flattening</h3>
                <p className="principleText">
                  Capture the words and context behind a vaccine-related
                  conversation before choosing what to do next.
                </p>
              </div>
            </StaggerItem>
            <StaggerItem className="principleCard">
              <span className="principleNumber">02</span>
              <div>
                <h3 className="principleTitle">Explain without overclaiming</h3>
                <p className="principleText">
                  Keep model associations visible as research support, never as
                  a diagnosis or a shortcut to certainty.
                </p>
              </div>
            </StaggerItem>
            <StaggerItem className="principleCard">
              <span className="principleNumber">03</span>
              <div>
                <h3 className="principleTitle">Share with care</h3>
                <p className="principleText">
                  Only approved public messages leave the review space, while
                  internal evidence stays protected.
                </p>
              </div>
            </StaggerItem>
          </Stagger>
        </div>
      </section>

      <section id="workflow" className="section workflowSection">
        <div className="container workflowLayout">
          <Reveal>
            <p className="sectionLabel">A visible path</p>
            <h2 className="sectionHeading">
              From a real question to a more useful next step.
            </h2>
            <p className="sectionIntro">
              Every part of the system has a clear place, a clear owner, and a
              clear boundary.
            </p>
          </Reveal>
          <Stagger className="workflowList">
            <StaggerItem className="workflowRow">
              <span className="workflowStep">Capture</span>
              <div>
                <h3 className="workflowTitle">Bring the conversation</h3>
                <p className="workflowText">
                  Community members and CHWs record what was heard without
                  losing the voice of the person who asked.
                </p>
              </div>
            </StaggerItem>
            <StaggerItem className="workflowRow">
              <span className="workflowStep">Review</span>
              <div>
                <h3 className="workflowTitle">Review with context</h3>
                <p className="workflowText">
                  Assigned health experts review the narrative, evidence, and
                  possible public wording inside a protected workspace.
                </p>
              </div>
            </StaggerItem>
            <StaggerItem className="workflowRow">
              <span className="workflowStep">Share</span>
              <div>
                <h3 className="workflowTitle">Return clarity</h3>
                <p className="workflowText">
                  Approved public messages and source-backed resources become
                  easier to find for the next conversation.
                </p>
              </div>
            </StaggerItem>
          </Stagger>
        </div>
      </section>

      <section className="section">
        <div className="container roleLayout">
          <Reveal>
            <p className="sectionLabel">Made for the people doing the work</p>
            <h2 className="sectionHeading">One system, different responsibilities.</h2>
            <p className="sectionIntro">
              The same calm visual language adapts to each role without hiding
              the rules that protect people and information.
            </p>
          </Reveal>
          <Stagger className="roleList">
            {roles.map((role) => (
              <StaggerItem className="roleListItem" key={role.name}>
                <div className="roleListIcon"><Icon name={role.icon} size={20} /></div>
                <div className="roleListCopy">
                  <h3>{role.name}</h3>
                  <p>{role.description}</p>
                </div>
                <Link className="roleListLink" href={role.link} aria-label={`See the ${role.name} path`}>
                  <ChevronRight size={20} aria-hidden="true" />
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="sectionTight">
        <div className="container">
          <div className="ctaPanel">
            <div className="ctaContent">
              <p className="sectionLabel">Start where you are</p>
              <h2 className="ctaHeading">Make the next health conversation a little clearer.</h2>
              <p className="ctaCopy">
                Browse public information or step into a workspace designed
                around care, context, and responsible review.
              </p>
              <div className="buttonRow">
                <Link className="darkButton" href="/auth">
                  Open the workspace <ArrowRight className="buttonIcon" />
                </Link>
                <Link className="quietButton" href="/vaccine-info" style={{ color: "rgba(255,255,255,0.74)" }}>
                  Browse updates
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="sectionTight" id="faq">
        <div className="narrowContainer">
          <Reveal>
            <p className="sectionLabel">A few clear answers</p>
            <h2 className="sectionHeading">Boundaries are part of the design.</h2>
          </Reveal>
          <div className="faqList">
            {faqItems.map((item) => (
              <details className="faqItem" key={item.question}>
                <summary>
                  {item.question}
                  <Icon name="plus" size={20} />
                </summary>
                <div className="faqAnswer">{item.answer}</div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
