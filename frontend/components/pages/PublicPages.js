"use client";
import { GuideIndex, ArticleReader } from "./ArticleReader";
import { FormConsent } from "../PrivacyControls";
import { hideSourceReferences } from "./assistantSections";
import { AnswerReview } from "./AnswerReview";
import { AssistantAnswer } from "./AssistantAnswer";
import { FaqSection } from "./FaqSection";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  HeartPulse,
  Library,
  ShieldCheck,
  Users,
} from "lucide-react";

import { api } from "../../lib/api";
import { formatDate, getInitials, humanize } from "../../lib/format";
import { useAuth } from "../auth/AuthProvider";
import { AppShell } from "../app/AppShell";
import { PageHeader } from "../app/PageHeader";
import { BrandMark } from "../brand/BrandMark";
import { Icon } from "../icons/Icon";
import { Reveal, Stagger, StaggerItem } from "../motion/Reveal";
import { SiteFooter } from "../site/SiteFooter";
import { SiteHeader } from "../site/SiteHeader";
import { ErrorState, LoadingState, useRemoteData } from "../app/RemoteState";
import { WorkflowJourney } from "../app/WorkflowJourney";

function PublicLayout({ children }) {
  return (
    <>
      <SiteHeader />
      <main className="pageTopSpace">{children}</main>
      <SiteFooter />
    </>
  );
}

export function PublicHomePage() {
  return (
    <PublicLayout>
      <section className="publicPageHeader">
        <div className="container splitGrid">
          <Reveal>
            <p className="sectionLabel">Public home</p>
            <h1 className="sectionHeading">
              A softer place to start a difficult conversation.
            </h1>
            <p className="sectionIntro">
              Browse approved vaccine information, find practical resources, or
              sign in when you are ready to keep your own work in one place.
            </p>
            <div className="buttonRow" style={{ marginTop: 28 }}>
              <Link className="primaryButton" href="/vaccine-info">
                Browse vaccine updates <ArrowRight size={16} />
              </Link>
              <Link className="secondaryButton" href="/auth">
                Open workspace
              </Link>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="quotePanel">
            <span className="pill dark">Welcome to VaxInfo</span>
            <h2>Ask a question or explore published vaccine information.</h2>
            <figcaption>
              Designed for community conversations and responsible review.
            </figcaption>
          </Reveal>
        </div>
      </section>
      <section className="sectionTight">
        <div className="container">
          <Reveal>
            <p className="sectionLabel">Quick access</p>
            <h2 className="sectionHeading">Start with what you need.</h2>
          </Reveal>
          <Stagger className="contentGrid" style={{ marginTop: 42 }}>
            <StaggerItem className="contentCard">
              <span className="cardIcon">
                <ShieldCheck size={21} />
              </span>
              <h3>Official vaccine information</h3>
              <p>
                Read approved, source backed information with the source and
                publication context close by.
              </p>
              <span className="contentCardMeta">
                Open public library <ArrowRight size={14} />
              </span>
            </StaggerItem>
            <StaggerItem className="contentCard">
              <span className="cardIcon">
                <Library size={21} />
              </span>
              <h3>Resources for conversations</h3>
              <p>
                Find practical guidance for listening, asking better questions,
                and sharing information with care.
              </p>
              <span className="contentCardMeta">
                Explore resources <ArrowRight size={14} />
              </span>
            </StaggerItem>
            <StaggerItem className="contentCard">
              <span className="cardIcon">
                <FileText size={21} />
              </span>
              <h3>Your own workspace</h3>
              <p>
                Sign in to keep narratives, review status, and account settings
                in one calm place.
              </p>
              <span className="contentCardMeta">
                Sign in to continue <ArrowRight size={14} />
              </span>
            </StaggerItem>
          </Stagger>
        </div>
      </section>
      <section className="sectionTight">
        <div className="container">
          <div className="buttonRow">
            <Link className="primaryButton" href="/ask">Ask a public question <ArrowRight size={16} /></Link>
            <Link className="secondaryButton" href="/submit-narrative">Submit a narrative without an account <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function GuestQuestionPage() {
  return <GuestSubmissionPage question />;
}

export function GuestNarrativePage() {
  return <GuestSubmissionPage />;
}

function GuestSubmissionPage({ question = false }) {
  const [content, setContent] = useState("");
  const [language, setLanguage] = useState("rw");
  const [topic, setTopic] = useState("");
  const [sourceContext, setSourceContext] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const body = question
        ? { content, language, external_ai: event.currentTarget.elements.external_ai.checked, ...(topic ? { topic } : {}) }
        : { content, language, ...(topic ? { topic } : {}), ...(sourceContext ? { source_context: sourceContext } : {}) };
      setResult(question ? await api.createQuestion(undefined, body) : await api.createNarrative(undefined, body));
      setContent("");
    } catch (requestError) {
      setError(requestError?.message || "We could not save your submission. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const questionResult = result?.question;
  const [copyStatus, setCopyStatus] = useState("");
  const narrativeResult = result && !question ? result : null;
  const questionAnalysis = result?.latest_analysis;
  const professionalResponse = result?.latest_professional_response;
  return (
    <PublicLayout>
      <section className="publicPageHeader"><div className="narrowContainer"><Reveal><p className="sectionLabel">{question ? "Ask a question" : "Share a narrative"}</p><h1 className="sectionHeading">{question ? "Start with the question." : "Keep the conversation heard."}</h1><p className="sectionIntro">{question ? "Ask in your own words. The response path stays visible and public-safe." : "Submit a vaccine-related conversation without creating an account. Save the tracking details we return."}</p></Reveal></div></section>
      <section className="sectionTight"><div className="narrowContainer detailGrid"><section className="workspacePanel"><form className="authForm" onSubmit={submit}><FormConsent ai={question} />{error ? <div className="formError" role="alert">{error}</div> : null}<label className="formField"><span className="formLabel">{question ? "Your question" : "What was shared?"}</span><textarea className="formTextarea" value={content} onChange={(event) => setContent(event.target.value)} maxLength={10000} required placeholder={question ? "Write your question in your own words..." : "Write down what you heard and the context needed for the next careful step."} /></label><div className="formFieldRow"><label className="formField"><span className="formLabel">Language</span><select className="formSelect" value={language} onChange={(event) => setLanguage(event.target.value)}><option value="rw">Kinyarwanda</option><option value="en">English</option><option value="fr">Français</option></select></label><label className="formField"><span className="formLabel">Topic <span className="formHint">(optional)</span></span><input className="formInput" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={255} /></label></div>{!question ? <label className="formField"><span className="formLabel">Source context <span className="formHint">(optional)</span></span><input className="formInput" value={sourceContext} onChange={(event) => setSourceContext(event.target.value)} maxLength={100} placeholder="e.g. community visit" /></label> : null}<div className="formHint">Avoid private medical information that is not needed for this conversation.</div><button className="primaryButton" type="submit" disabled={loading}>{loading ? "Saving..." : question ? "Send question" : "Submit narrative"} <SendIcon /></button></form></section><section className="workspacePanel dark"><div className="panelHeader"><div><h2>What happens next</h2><p>Human boundaries stay visible.</p></div><ShieldCheck size={20} color="#f4c1a5" /></div><ul className="bodyCopy" style={{ color: "var(--workspace-secondary)", paddingLeft: 18, lineHeight: 1.8 }}><li>Guest submissions are stored without creating an account.</li><li>A narrative returns a private tracking code.</li><li>Internal review notes are never shown in the public view.</li></ul></section></div></section>
      {narrativeResult ? <section className="sectionTight"><div className="narrowContainer"><div className="workspacePanel"><div className="panelHeader"><div><h2>Save your tracking code</h2><p>Keep this code private. You’ll need it to check your narrative.</p></div><CheckCircle2 size={22} color="var(--success)" /></div><div className="detailFacts"><div className="factRow"><span>Tracking code</span><strong className="breakable">{narrativeResult.tracking_code}</strong></div><button type="button" className="secondaryButton" onClick={async () => {
        try {
          await navigator.clipboard.writeText(narrativeResult.tracking_code);
          setCopyStatus("Copied");
        } catch {
          setCopyStatus("Select the code and copy it manually.");
        }
      }}>Copy tracking code</button><span role="status">{copyStatus}</span></div><Link className="secondaryButton" href="/narratives/track" style={{ marginTop: 24 }}>Track this narrative <ArrowRight size={15} /></Link></div><div className="workspacePanel workflowJourneyPanel"><WorkflowJourney eyebrow="Narrative path" title="What happens after submission" steps={[{ label: "Narrative received", detail: "Your narrative has been received.", state: "complete" }, { label: "Health Expert review", detail: "A reviewer checks the context and supporting evidence.", state: "current" }, { label: "Approved message", detail: "Only a reviewed public message can be shared back or published.", state: "pending" }]} /></div></div></section> : null}
      {questionResult ? <section className="sectionTight"><div className="narrowContainer"><div className="detailGrid"><div className="workspacePanel"><div className="panelHeader"><div><h2>AI answer</h2><p>{humanize(questionResult.status)} / {formatDate(questionResult.created_at)}</p></div><CheckCircle2 size={22} color="var(--success)" /></div><AssistantAnswer answer={questionAnalysis?.answer || "The AI response is not available yet."} /><AnswerReview key={result.review_receipt} detail={result}/>{questionAnalysis?.explanation ? <p className="formHint" style={{ marginTop: 18 }}>{hideSourceReferences(questionAnalysis.explanation)}</p> : null}{questionAnalysis?.limitations ? <div className="noticePanel" style={{ marginTop: 18 }}><InfoIcon /><span>{hideSourceReferences(questionAnalysis.limitations)}</span></div> : null}{professionalResponse ? <div className="responseBlock"><p className="sectionLabel">Professional response</p><p className="bodyCopy">{professionalResponse.response}</p></div> : null}</div><div className="workspacePanel workflowJourneyPanel"><WorkflowJourney eyebrow="Question path" title="AI answer first, professional response next" steps={[{ label: "Question received", detail: "Your question is saved and kept in the response queue.", state: "complete" }, { label: "AI answer", detail: questionAnalysis?.answer ? "An AI-assisted answer was generated from approved vaccine content." : "Waiting for an available analysis provider.", state: questionAnalysis ? "complete" : "current" }, { label: "Professional response", detail: professionalResponse ? "A Health Expert response is available." : "A Health Expert still needs to review and publish the final response.", state: professionalResponse ? "complete" : "current" }, { label: "Public answer", detail: professionalResponse ? "The published professional answer can be shared publicly." : "This becomes public only after professional publication.", state: professionalResponse ? "complete" : "pending" }]} /></div></div></div></section> : null}
    </PublicLayout>
  );
}

function SendIcon() {
  return <ArrowRight size={16} aria-hidden="true" />;
}

export function ResourcesPage() {
  const { data, loading, error, reload } = useRemoteData(
    () => api.listVaccineContent({}),
    [],
  );
  const items = Array.isArray(data) ? data : [];
  return (
    <PublicLayout>
      <section className="publicPageHeader">
        <div className="container">
          <Reveal>
            <p className="sectionLabel">Resources</p>
            <h1 className="sectionHeading">
              A library for the next conversation.
            </h1>
            <p className="sectionIntro">
              Use approved information and practical guidance to prepare,
              listen, explain, and follow up responsibly.
            </p>
          </Reveal>
        </div>
      </section>
      <section className="sectionTight">
        <div className="container">
          {loading ? <LoadingState label="Loading approved resources" /> : null}
          {error ? <ErrorState error={error} onRetry={reload} /> : null}
          {!loading && !error && items.length === 0 ? <div className="emptyState"><BookOpen size={26} /><h3>No approved resources yet</h3><p>Source-backed resources will appear after content is published in the registry.</p></div> : null}
          {!loading && !error && items.length > 0 ? <Stagger className="contentGrid">{items.map((item) => <StaggerItem className="contentCard" key={item.id}><span className="cardIcon"><BookOpen size={21} /></span><span className="pill" style={{ marginTop: 18 }}>{item.category}</span><h3>{item.title}</h3><p>{item.summary}</p><div className="contentCardMeta">{item.source?.name || "Source-backed content"} <ArrowRight size={14} /></div><Link className="roleCardLink" href={`/vaccine-info/${item.id}`}>Read resource <ArrowRight size={15} /></Link></StaggerItem>)}</Stagger> : null}
        </div>
      </section>
    </PublicLayout>
  );
}

export function VaccineInfoPage() {
  const [topic, setTopic] = useState("");
  const { data, loading, error, reload } = useRemoteData(
    () => api.listVaxInfoKnowledge({ topic }),
    [topic],
  );
  const items = Array.isArray(data) ? data : [];
  const topics = [...new Set(items.map((item) => item.topic).filter(Boolean))];

  return (
    <PublicLayout>
      <section className="publicPageHeader">
        <div className="container">
          <Reveal>
            <p className="sectionLabel">Official information</p>
            <h1 className="sectionHeading">
            Source-backed vaccine knowledge with the evidence kept in view.
            </h1>
            <p className="sectionIntro">
              This library is loaded from the authoritative VaxInfo medical
              knowledge package. It supports general education, not personal
              diagnosis or treatment.
            </p>
          </Reveal>
        </div>
      </section>
      <section className="sectionTight">
        <div className="container">
          <GuideIndex />
          <div className="filterBar" style={{ marginBottom: 28 }}>
            <label className="filterControl">
                <span className="srOnly">Topic</span>
                <select className="formSelect" value={topic} onChange={(event) => setTopic(event.target.value)}>
                  <option value="">All topics</option>
                  {topics.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
            </label>
          </div>
          {loading ? <LoadingState label="Loading approved updates" /> : null}
          {error ? <ErrorState error={error} onRetry={reload} /> : null}
          {!loading && !error && items.length === 0 ? <div className="emptyState"><BookOpen size={26} /><h3>No knowledge records found</h3><p>Try another topic.</p></div> : null}
          {!loading && !error && items.length > 0 ? <Stagger className="contentGrid">
            {items.map((item) => (
              <StaggerItem className="contentCard" key={item.id}>
                <span className="cardIcon">
                  <BookOpen size={21} />
                </span>
                <span className="pill" style={{ marginTop: 18 }}>
                  {item.topic || "General information"}
                </span>
                <h3>{item.vaccine}</h3>
                <p>{item.detail}</p>
                {item.practical_note ? <p className="formHint" style={{ marginTop: 14 }}>{item.practical_note}</p> : null}
                <div className="contentCardMeta">{item.evidence_status || "Source-backed medical summary"}</div>
                {item.source_urls ? <a className="roleCardLink" href={item.source_urls.split("|")[0].trim()} target="_blank" rel="noreferrer">Open source <ExternalLink size={15} /></a> : null}
              </StaggerItem>
            ))}
          </Stagger> : null}
        </div>
      </section>
    </PublicLayout>
  );
}

export function VaccineArticlePage() {
  const params = useParams();
  const contentId = Array.isArray(params?.contentId) ? params.contentId[0] : params?.contentId;
  if (contentId?.startsWith("guide-")) return <PublicLayout><ArticleReader id={contentId} /></PublicLayout>;
  return <RegistryArticle contentId={contentId} />;
}

function RegistryArticle({ contentId }) {
  const { data: update, loading, error, reload } = useRemoteData(
    () => api.getVaccineContent(contentId),
    [contentId],
    Boolean(contentId),
  );
  return (
    <PublicLayout>
      <section className="publicPageHeader">
        <div className="narrowContainer">
          <Reveal>
            <Link className="panelLink" href="/vaccine-info">
              Back to vaccine updates
            </Link>
            <p className="sectionLabel" style={{ marginTop: 38 }}>
              {update?.category || "Official information"}
            </p>
            <h1 className="sectionHeading">{update?.title || "Vaccine update"}</h1>
            <p className="sectionIntro">{update?.summary || "Source-backed information from the VaxInfo registry."}</p>
          </Reveal>
        </div>
      </section>
      <section className="sectionTight">
        <div className="narrowContainer detailGrid">
          {loading ? <LoadingState label="Loading this update" /> : null}
          {error ? <ErrorState error={error} onRetry={reload} /> : null}
          {!loading && !error && update ? <>
            <Reveal className="workspacePanel">
              <div className="articleBody">{update.body}</div>
              <div className="noticePanel" style={{ marginTop: 26 }}>
                <InfoIcon />
                <span>Public content is for conversation and learning, not personal medical advice.</span>
              </div>
            </Reveal>
            <Reveal className="workspacePanel">
            <div className="panelHeader">
              <div>
                <h2>Source attribution</h2>
                <p>Keep provenance close to the content.</p>
              </div>
              <ExternalLink size={18} color="var(--accent)" />
            </div>
            <div className="detailFacts">
              <div className="factRow">
                <span>Source</span>
                <strong>{update.source?.name || "Source unavailable"}</strong>
              </div>
              <div className="factRow">
                <span>Published</span>
                <strong>{formatDate(update.published_at || update.created_at, "Not available")}</strong>
              </div>
              <div className="factRow">
                <span>Language</span>
                <strong>{humanize(update.language)}</strong>
              </div>
              <div className="factRow">
                <span>Topic</span>
                <strong>{update.category}</strong>
              </div>
            </div>
            <a
              className="secondaryButton"
              href={update.source?.url || "#source"}
              target="_blank"
              rel="noreferrer"
              style={{ marginTop: 24 }}
            >
              Open original source <ExternalLink size={15} />
            </a>
            </Reveal>
          </> : null}
        </div>
      </section>
    </PublicLayout>
  );
}

function InfoIcon() {
  return <Icon name="info" size={18} />;
}

export function ApprovedNarrativesPage() {
  const { data, loading, error, reload } = useRemoteData(
    () => api.listPublishedNarratives({ page: 1, page_size: 50 }),
    [],
  );
  const items = data?.items || [];
  return (
    <PublicLayout>
      <section className="publicPageHeader">
        <div className="container">
          <Reveal>
            <p className="sectionLabel">Approved narratives</p>
            <h1 className="sectionHeading">
              Public messages that passed through human review.
            </h1>
            <p className="sectionIntro">
              Only the approved public message is shown here. Original
              submissions, internal notes, and evidence remain protected.
            </p>
          </Reveal>
        </div>
      </section>
      <section className="sectionTight">
        <div className="container">
          {loading ? <LoadingState label="Loading approved messages" /> : null}
          {error ? <ErrorState error={error} onRetry={reload} /> : null}
          {!loading && !error && items.length === 0 ? <div className="emptyState"><MessageCircleIcon /><h3>No approved messages yet</h3><p>Messages will appear here after a Health Expert approves and publishes them.</p></div> : null}
          {!loading && !error && items.length > 0 ? <Stagger className="contentGrid">
            {items.map((item) => <StaggerItem className="contentCard" key={item.id}>
              <span className="cardIcon"><MessageCircleIcon /></span>
              <span className="pill success" style={{ marginTop: 18 }}>Approved</span>
              <h3>{item.topic || "Approved community message"}</h3>
              <p>{item.published_content}</p>
              <div className="contentCardMeta">{humanize(item.language)} <span aria-hidden="true">/</span> {formatDate(item.published_at)}</div>
            </StaggerItem>)}
          </Stagger> : null}
        </div>
      </section>
    </PublicLayout>
  );
}

export function TrackNarrativePage() {
  const [trackingCode, setTrackingCode] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      setResult(await api.trackNarrative({ tracking_code: trackingCode.trim() }));
    } catch (requestError) {
      setResult(null);
      setError(requestError?.message || "We could not find a narrative with those details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PublicLayout>
      <section className="publicPageHeader">
        <div className="narrowContainer">
          <Reveal>
            <h1 className="sectionHeading">Track your narrative</h1>
            <p className="sectionIntro">Keep your tracking code private. Anyone with it can view your submission.</p>
          </Reveal>
        </div>
      </section>
      <section className="sectionTight">
        <div className="narrowContainer">
          <section className="workspacePanel">
            <form className="authForm" onSubmit={submit}>
              {error ? <div className="formError" role="alert">{error}</div> : null}
              <label className="formField"><span className="formLabel">Tracking code</span><input className="formInput" type="password" value={trackingCode} onChange={(event) => setTrackingCode(event.target.value)} minLength={32} required autoComplete="off" /></label>
              <button className="primaryButton" type="submit" disabled={loading}>{loading ? "Checking..." : "Track narrative"} <ArrowRight size={16} /></button>
            </form>
          </section>
        </div>
      </section>
      {result ? <section className="sectionTight"><div className="narrowContainer"><div className="workspacePanel"><div className="panelHeader"><div><h2>{humanize(result.current_status)}</h2><p>{formatDate(result.updated_at)}</p></div><span className="pill success">Matched</span></div><p className="bodyCopy">{result.content}</p><WorkflowJourney eyebrow="Narrative path" title="Where your submission is now" steps={[{ label: "Narrative received", detail: "Your original submission was stored securely.", state: "complete" }, { label: "Health Expert review", detail: result.current_status === "submitted" ? "Waiting for assignment to a Health Expert." : result.current_status === "pending" ? "Waiting for the reviewer to begin." : "The narrative has entered the review process.", state: ["in_review", "requires_escalation", "reviewed", "response_available"].includes(result.current_status) ? "complete" : "current" }, { label: "Approved message", detail: result.reviewer_response ? "A public-safe reviewer response is available." : "Only an approved reviewer response will be shown here.", state: result.reviewer_response ? "complete" : "pending" }]} /><div className="timelineList">{(result.events || []).map((event, index) => <div className="timelineItem" key={`${event.status}-${event.occurred_at}`}><span className="timelineDot" aria-hidden="true" /> <div><strong>{humanize(event.status)}</strong><span>{formatDate(event.occurred_at)}</span></div></div>)}</div>{result.reviewer_response ? <div className="noticePanel" style={{ marginTop: 22 }}><MessageCircleIcon /><span>{result.reviewer_response}</span></div> : null}</div></div></section> : null}
    </PublicLayout>
  );
}

export function PublicQuestionPage() {
  const params = useParams();
  const questionId = Array.isArray(params?.questionId) ? params.questionId[0] : params?.questionId;
  const { data, loading, error, reload } = useRemoteData(
    () => api.getPublicQuestion(questionId),
    [questionId],
    Boolean(questionId),
  );
  return (
    <PublicLayout>
      <section className="publicPageHeader">
        <div className="narrowContainer">
          <Reveal>
            <p className="sectionLabel">Published response</p>
            <h1 className="sectionHeading">A question, answered with care.</h1>
            <p className="sectionIntro">Only questions with a published professional response are available in this public view.</p>
          </Reveal>
        </div>
      </section>
      <section className="sectionTight">
        <div className="narrowContainer">
          {loading ? <LoadingState label="Loading published response" /> : null}
          {error ? <ErrorState error={error} onRetry={reload} /> : null}
          {!loading && !error && data ? <div className="detailGrid"><section className="quotePanel"><span className="pill dark">{humanize(data.question.status)}</span><blockquote>“{data.question.content}”</blockquote><figcaption>{humanize(data.question.language)} <span aria-hidden="true">/</span> {formatDate(data.question.created_at)}</figcaption></section><section className="workspacePanel"><div className="panelHeader"><div><h2>Professional response</h2><p>Published {formatDate(data.latest_professional_response.created_at)}</p></div><MessageCircleIcon /></div><p className="bodyCopy">{data.latest_professional_response.response}</p><div className="noticePanel" style={{ marginTop: 24 }}><ShieldCheck size={18} /><span>Read this as public health information, not personal medical advice.</span></div></section></div> : null}
        </div>
      </section>
    </PublicLayout>
  );
}

function MessageCircleIcon() {
  return <Icon name="message" size={21} />;
}

export function HelpPage() {
  return (
    <PublicLayout>
      <FaqSection />
      <section className="publicPageHeader">
        <div className="narrowContainer">
          <Reveal>
            <p className="sectionLabel">Help and support</p>
            <h1 className="sectionHeading">Need a hand finding your way?</h1>
            <p className="sectionIntro">
              Find a few quick answers, then contact the team when you need help
              with access or account questions.
            </p>
          </Reveal>
        </div>
      </section>
      <section className="sectionTight">
        <div className="narrowContainer">
          <Stagger className="contentGrid">
            <StaggerItem className="contentCard">
              <span className="cardIcon">
                <HelpIcon />
              </span>
              <h3>Account access</h3>
              <p>
                Use the sign in and password recovery paths to get back into
                your workspace.
              </p>
              <Link className="roleCardLink" href="/login">
                Go to sign in <ArrowRight size={15} />
              </Link>
            </StaggerItem>
            <StaggerItem className="contentCard">
              <span className="cardIcon">
                <ShieldCheck size={21} />
              </span>
              <h3>Responsible use</h3>
              <p>
                VaxInfo supports research and decision support. It does not
                replace qualified health professionals.
              </p>
              <Link className="roleCardLink" href="/why">
                Read the boundaries <ArrowRight size={15} />
              </Link>
            </StaggerItem>
            <StaggerItem className="contentCard">
              <span className="cardIcon">
                <MessageCircleIcon />
              </span>
              <h3>Contact support</h3>
              <p>
                Send a request without including private medical information.
              </p>
              <Link className="roleCardLink" href="/legal/business">View contact details <ArrowRight size={15} /></Link>
            </StaggerItem>
          </Stagger>
        </div>
      </section>
    </PublicLayout>
  );
}

function HelpIcon() {
  return <Icon name="help" size={21} />;
}

export function ProfilePage() {
  const { user, loading } = useAuth();

  if (loading) {
    return <main className="protectedLoading"><LoadingState label="Opening your profile" /></main>;
  }

  if (user) {
    const displayName = user.full_name || user.email;
    return (
      <AppShell role="community">
        <PageHeader
          eyebrow="Profile"
          title={displayName}
          description="View your account details or update your personal information."
          actions={(
            <>
              <Link className="primaryButton" href="/account/edit">Edit profile <ArrowRight size={16} /></Link>
              <Link className="secondaryButton" href="/settings">Account settings</Link>
            </>
          )}
        />
        <section className="workspacePanel">
          <div className="panelHeader">
            <div className="roleSwitcher" style={{ background: "none", border: 0, padding: 0 }}>
              <span className="avatar">{getInitials(displayName)}</span>
              <div className="roleSwitcherText">
                <strong>{displayName}</strong>
                <span>{humanize(user.role || "community_member")}</span>
              </div>
            </div>
          </div>
          <div className="detailFacts">
            <div className="factRow"><span>Full name</span><strong>{user.full_name || "Not provided"}</strong></div>
            <div className="factRow"><span>Email address</span><strong>{user.email}</strong></div>
            <div className="factRow"><span>Role</span><strong>{humanize(user.role || "community_member")}</strong></div>
            <div className="factRow"><span>Account status</span><strong>{humanize(user.status || (user.is_active ? "active" : "inactive"))}</strong></div>
            <div className="factRow"><span>Email verified</span><strong>{user.email_verified_at ? formatDate(user.email_verified_at) : "Not verified"}</strong></div>
            <div className="factRow"><span>Member since</span><strong>{formatDate(user.created_at)}</strong></div>
          </div>
        </section>
      </AppShell>
    );
  }

  return (
    <PublicLayout>
      <section className="publicPageHeader">
        <div className="narrowContainer">
          <Reveal>
            <p className="sectionLabel">Profile</p>
            <h1 className="sectionHeading">
              Sign in to see your VaxInfo space.
            </h1>
            <p className="sectionIntro">
              Your personal profile, narratives, and account settings are
              available after authentication.
            </p>
            <div className="buttonRow" style={{ marginTop: 27 }}>
              <Link className="primaryButton" href="/login">
                Sign in <ArrowRight size={16} />
              </Link>
              <Link className="secondaryButton" href="/register">
                Create an account
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </PublicLayout>
  );
}
