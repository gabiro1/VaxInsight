"use client";
import { FormConsent } from "../PrivacyControls";
import { hideSourceReferences } from "./assistantSections";
import { AnswerReview } from "./AnswerReview";
import { AssistantAnswer } from "./AssistantAnswer";
import { FaqSection } from "./FaqSection";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  SquarePen,
  Plus,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileText,
  Info,
  MessageCircle,
  Send,
  ShieldCheck,
} from "lucide-react";
import { memo, useEffect, useState } from "react";

import { useAuth } from "../auth/AuthProvider";
import { api, getApiErrorMessage } from "../../lib/api";
import { formatDate, humanize, statusTone } from "../../lib/format";
import { AppShell } from "../app/AppShell";
import { PageHeader } from "../app/PageHeader";
import { StatusPill } from "../app/StatusPill";
import { EmptyWorkspace, StatusLegend } from "../app/WorkspacePanels";
import { Icon } from "../icons/Icon";
import { ErrorState, LoadingState, useRemoteData } from "../app/RemoteState";
import { WorkflowJourney } from "../app/WorkflowJourney";
import { Reveal, Stagger, StaggerItem } from "../motion/Reveal";

import { saveDraft, currentDraft } from "../../lib/analysisDraft";

function routeParam(params, name) {
  const value = params?.[name];
  return Array.isArray(value) ? value[0] : value;
}

function useProtectedIdentity() {
  const auth = useAuth();
  return {
    ...auth,
    enabled: !auth.loading && Boolean(auth.token),
  };
}

export function NarrativeComposerPage({ question = false }) {
  const router = useRouter();
  const params = useParams();
  const { token, loading: authLoading } = useAuth();
  const [content, setContent] = useState("");
  const [language, setLanguage] = useState("rw");
  const [topic, setTopic] = useState("");
  const [sourceContext, setSourceContext] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const editId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("edit")
      : null;
  const { data: existing, loading: loadingExisting } = useRemoteData(
    () => api.getNarrative(token, editId),
    [token, editId],
    !question && !authLoading && Boolean(token && editId),
  );

  useEffect(() => {
    if (!existing) return;
    setContent(existing.content || "");
    setLanguage(existing.language || "rw");
    setTopic(existing.topic || "");
    setSourceContext(existing.source_context || "");
  }, [existing]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = question
        ? {
            content,
            language,
            external_ai: event.currentTarget.elements.external_ai.checked,
            ...(topic ? { topic } : {}),
          }
        : {
            content,
            language,
            ...(topic ? { topic } : {}),
            ...(sourceContext ? { source_context: sourceContext } : {}),
          };
      const result = question
        ? await api.createQuestion(token, body)
        : editId
          ? await api.updateNarrative(token, editId, body)
          : await api.createNarrative(token, body);
      setSaved(true);
      const destination = question
        ? `/questions/${result.question?.id || result.id}`
        : `/narratives/${result.id}`;
      router.push(destination);
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell role="community">
      <PageHeader
        eyebrow={
          question
            ? "Question composer"
            : editId
              ? "Edit narrative"
              : "Narrative composer"
        }
        title={
          question
            ? "Ask about vaccines."
            : "Keep the conversation close to the words that started it."
        }
        description={
          question
            ? "Tell us what you want to understand in your own words."
            : "Record a vaccine related narrative with enough context for the next careful step."
        }
        actions={
          <Link
            className="secondaryButton"
            href={question ? "/questions" : "/narratives"}
          >
            Back to list <ArrowRight size={16} />
          </Link>
        }
      />
      {loadingExisting ? (
        <LoadingState label="Loading narrative to edit" />
      ) : null}
      <div className="detailGrid">
        <section className="workspacePanel">
          <form className="authForm" onSubmit={submit}>
            <FormConsent ai={question} />
            {error ? (
              <div className="formError" role="alert">
                {error}
              </div>
            ) : null}
            {saved ? (
              <div className="formNotice">
                <CheckCircle2 size={17} />
                <span>Saved to your VaxInfo account.</span>
              </div>
            ) : null}
            <label className="formField">
              <span className="formLabel">
                {question ? "Your question" : "What was shared?"}
              </span>
              <textarea
                className="formTextarea"
                value={content}
                onChange={(event) => {
                  setContent(event.target.value);
                  setSaved(false);
                }}
                placeholder={
                  question
                    ? "Write your question in your own words..."
                    : "Write down what you heard, what was asked, and any context that may help the next person understand."
                }
                maxLength={10000}
                required
              />
            </label>
            <div className="formFieldRow">
              <label className="formField">
                <span className="formLabel">Language</span>
                <select
                  className="formSelect"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                >
                  <option value="rw">Kinyarwanda</option>
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                </select>
              </label>
              <label className="formField">
                <span className="formLabel">
                  Topic <span className="formHint">(optional)</span>
                </span>
                <input
                  className="formInput"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  maxLength={255}
                  placeholder="e.g. routine immunization"
                />
              </label>
            </div>
            {!question ? (
              <label className="formField">
                <span className="formLabel">
                  Source context <span className="formHint">(optional)</span>
                </span>
                <input
                  className="formInput"
                  value={sourceContext}
                  onChange={(event) => setSourceContext(event.target.value)}
                  maxLength={100}
                  placeholder="e.g. community visit"
                />
              </label>
            ) : null}
            <div className="formHint">
              Up to 10,000 characters. Avoid private medical information that is
              not needed for this conversation.
            </div>
            <div className="buttonRow">
              <button className="primaryButton" type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : question
                    ? "Send question"
                    : editId
                      ? "Save changes"
                      : "Save narrative"}{" "}
                <Send size={16} />
              </button>
              <Link
                className="quietButton"
                href={question ? "/questions" : "/narratives"}
              >
                Cancel
              </Link>
            </div>
          </form>
        </section>
        <section className="workspacePanel dark">
          <div className="panelHeader">
            <div>
              <h2>Before you continue</h2>
              <p>Keep the purpose in view.</p>
            </div>
            <Info size={20} color="#f4c1a5" />
          </div>
          <ul
            className="bodyCopy"
            style={{
              color: "var(--workspace-secondary)",
              paddingLeft: 18,
              lineHeight: 1.8,
            }}
          >
            <li>Use the words people actually used.</li>
            <li>Add only the context needed for review.</li>
            <li>Do not treat this form as a medical consultation.</li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}

function isGreeting(content = "") {
  return /^(hi|hello|hey|hy|hie|muraho|mwiriwe|amakuru)[!,.?\s]*$/i.test(
    content.trim(),
  );
}

function detectQuestionLanguage(content = "") {
  const kinyarwandaMarkers =
    /\b(ese|inkingo|urukingo|ubuzima|umwana|abana|mwaramutse|mwiriwe|muraho|amakuru|ndashaka|wabaza|iki|gute|kuki|ryari|ninde|ndashimira|rwacu)\b/i;
  return kinyarwandaMarkers.test(content) ? "rw" : "en";
}

function greetingAnswer(language = "rw") {
  return language === "en"
    ? "Hi! I’m VaxInfo AI. Ask me a vaccine-related question."
    : "Muraho! Ndi VaxInfo AI. Baza ikibazo kijyanye n’inkingo.";
}

const QuestionChatTurn = memo(function QuestionChatTurn({ thread }) {
  const { token } = useAuth();
  const question = thread.question || {};
  const greeting = isGreeting(question.content);
  const answer = greeting
    ? greetingAnswer(question.language)
    : thread.latest_analysis?.answer;

  return (
    <div className="chatTurn">
      <div className="chatMessage chatMessageUser">
        <div className="chatMessageLabel">You</div>
        <p>{question.content || "Question unavailable"}</p>
        <span>{formatDate(question.created_at)}</span>
      </div>
      <div className="chatMessage chatMessageAssistant">
        <span className="chatAvatar" aria-hidden="true">
          <Bot size={15} />
        </span>
        <div className="chatMessageBody">
          <div className="chatMessageLabel">
            VaxInfo AI{" "}
            <span className={`pill ${answer ? "success" : "warning"}`}>
              {answer ? "Ready" : "Waiting"}
            </span>
          </div>
          {answer ? (
            <>
              <AssistantAnswer answer={answer} />
              {!greeting && (
                <AnswerReview
                  key={thread.latest_analysis?.id}
                  detail={thread}
                  token={token}
                />
              )}
            </>
          ) : (
            <div
              className="chatTyping"
              aria-label="Waiting for the AI response"
            >
              <span />
              <span />
              <span />
            </div>
          )}
          {!greeting && thread.latest_analysis?.explanation ? (
            <p className="chatMessageNote">
              {hideSourceReferences(thread.latest_analysis.explanation)}
            </p>
          ) : null}
          {!greeting && thread.latest_analysis?.limitations ? (
            <p className="chatMessageNote">
              {hideSourceReferences(thread.latest_analysis.limitations)}
            </p>
          ) : null}
        </div>
      </div>
      {!greeting &&
        (thread.latest_professional_response ? (
          <div className="chatMessage chatMessageProfessional">
            <span className="chatAvatar professionalAvatar" aria-hidden="true">
              <ShieldCheck size={15} />
            </span>
            <div className="chatMessageBody">
              <div className="chatMessageLabel">
                Health Expert <span className="pill success">Published</span>
              </div>
              <p>{thread.latest_professional_response.response}</p>
            </div>
          </div>
        ) : (
          <div className="chatMessage chatMessagePending">
            <span className="chatAvatar pendingAvatar" aria-hidden="true">
              <ShieldCheck size={15} />
            </span>
            <div className="chatMessageBody">
              <div className="chatMessageLabel">Professional response</div>
              <p>
                This question is still waiting for a Health Expert response.
              </p>
            </div>
          </div>
        ))}
    </div>
  );
});

function QuestionPages({ page, setPage, more, disabled }) {
  if (!page && !more) return null;
  return (
    <nav aria-label="Question pages">
      <button disabled={!page || disabled} onClick={() => setPage(page - 1)}>
        Previous page
      </button>
      <span> Page {page + 1} </span>
      <button disabled={!more || disabled} onClick={() => setPage(page + 1)}>
        Next page
      </button>
    </nav>
  );
}

export function QuestionListPage() {
  const { token, loading: authLoading } = useAuth();
  const [page, setPage] = useState(0);
  const { data, loading, error, reload } = useRemoteData(
    () => api.listThreads(token, { offset: page * 25, limit: 26 }),
    [token, page],
    !authLoading && Boolean(token),
  );
  const [threads, setThreads] = useState([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  useEffect(() => {
    if (!token || !Array.isArray(data)) {
      setThreads([]);
      return undefined;
    }

    setThreads(data.slice(0, 25).reverse());
  }, [data, token]);

  async function submitQuestion(event) {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setSendError("");
    try {
      const content = draft.trim();
      const language = detectQuestionLanguage(content);
      if (isGreeting(content)) {
        setThreads((current) => [
          ...current,
          {
            question: {
              id: `greeting-${Date.now()}`,
              content,
              language,
              created_at: new Date().toISOString(),
              status: "responded",
            },
            latest_analysis: {
              status: "ready",
              answer: greetingAnswer(language),
            },
          },
        ]);
        setDraft("");
        return;
      }
      const pending = {
        question: {
          content,
          language,
          created_at: new Date().toISOString(),
          id: "pending",
        },
      };
      setThreads((current) => [...current, pending]);
      setDraft("");
      try {
        const result = await api.createQuestion(token, {
          content,
          language,
          external_ai: event.currentTarget.elements.external_ai.checked,
        });
        if (page) setPage(0);
        setThreads((current) =>
          current.map((row) => (row === pending ? result : row)),
        );
      } catch (error) {
        setThreads((current) => current.filter((row) => row !== pending));
        setDraft(content);
        setSendError(getApiErrorMessage(error));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <AppShell role="community">
      <PageHeader
        eyebrow="VaxInfo assistant"
        title="Ask a question in your own words."
        description="The AI responds first using approved vaccine information. A Health Expert response appears separately when it is reviewed and published."
      />
      {loading ? <LoadingState label="Loading your questions" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error ? (
        <div className="chatLayout">
          <section
            className="chatPanel"
            aria-label="VaxInfo question conversation"
          >
            <div className="chatPanelHeader">
              <div className="chatIdentity">
                <span className="chatIdentityMark">
                  <Bot size={16} />
                </span>
                <div>
                  <p className="sectionLabel">VaxInfo AI</p>
                  <h2>Questions</h2>
                </div>
              </div>
            </div>
            <QuestionPages
              page={page}
              setPage={setPage}
              more={data?.length > 25}
              disabled={sending}
            />
            <div className="chatMessages">
              {threads.length === 0 ? (
                <div className="chatEmpty">
                  <MessageCircle size={22} />
                  <h3>Start the conversation</h3>
                  <p>
                    Write your vaccine question below. Your AI response will
                    appear here.
                  </p>
                </div>
              ) : (
                threads.map((thread) => (
                  <QuestionChatTurn
                    thread={thread}
                    key={thread.question?.id || thread.id}
                  />
                ))
              )}
            </div>
            <form className="chatComposer" onSubmit={submitQuestion}>
              <FormConsent ai />
              {sendError ? (
                <div className="formError" role="alert">
                  {sendError}
                </div>
              ) : null}
              <div className="chatComposerBar">
                <textarea
                  disabled={sending}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Message VaxInfo AI..."
                  maxLength={10000}
                  required
                  aria-label="Ask a vaccine question"
                />
                <button
                  className="chatSendButton"
                  type="submit"
                  disabled={sending}
                  aria-label={sending ? "Sending question" : "Send question"}
                >
                  <Send size={17} />
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </AppShell>
  );
}

export function QuestionDetailPage() {
  const params = useParams();
  const questionId = routeParam(params, "questionId");
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(
    () => api.getQuestion(token, questionId),
    [token, questionId],
    !authLoading && Boolean(token && questionId),
  );
  const [externalAI, setExternalAI] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [actionError, setActionError] = useState("");

  async function requestAnalysis() {
    setRequesting(true);
    setActionError("");
    try {
      await api.requestQuestionAnalysis(token, questionId, externalAI);
      reload();
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError));
    } finally {
      setRequesting(false);
    }
  }

  const question = data?.question;
  return (
    <AppShell role="community">
      {loading ? <LoadingState label="Loading question" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error && question ? (
        <>
          <PageHeader
            eyebrow="Question details"
            title={question.content}
            description="Your question stays private to your account while it follows the available review path."
            actions={
              <Link className="secondaryButton" href="/questions">
                Back to questions <ArrowRight size={16} />
              </Link>
            }
          />
          {actionError ? (
            <div className="formError" role="alert">
              {actionError}
            </div>
          ) : null}
          <div className="detailGrid">
            <section className="quotePanel">
              <span className="pill dark">
                {data.reviewed_at ? "Reviewed" : humanize(question.status)}
              </span>
              <blockquote>“{question.content}”</blockquote>
              <figcaption>
                {formatDate(question.created_at)}{" "}
                <span aria-hidden="true">/</span> {humanize(question.language)}
              </figcaption>
            </section>
            <section className="workspacePanel">
              <div className="panelHeader">
                <div>
                  <h2>
                    {data.latest_professional_response
                      ? "Professional response"
                      : "Response path"}
                  </h2>
                  <p>
                    {data.latest_analysis?.status
                      ? `Analysis status: ${humanize(data.latest_analysis.status)}`
                      : "AI response status is not available yet."}
                  </p>
                </div>
                <ShieldCheck size={20} color="var(--accent)" />
              </div>
              {data.latest_analysis?.answer ? (
                <div className="responseBlock">
                  <p className="sectionLabel">AI answer</p>
                  <AssistantAnswer answer={data.latest_analysis.answer} />
                  <AnswerReview
                    key={data.latest_analysis.id}
                    detail={data}
                    token={token}
                  />
                  {data.latest_analysis.explanation ? (
                    <p className="formHint" style={{ marginTop: 14 }}>
                      {hideSourceReferences(data.latest_analysis.explanation)}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="bodyCopy">
                  The AI response is not available yet.
                </p>
              )}
              {data.latest_professional_response ? (
                <div className="responseBlock">
                  <p className="sectionLabel">Professional response</p>
                  <p className="bodyCopy">
                    {data.latest_professional_response.response}
                  </p>
                </div>
              ) : (
                <div className="noticePanel" style={{ marginTop: 18 }}>
                  <Info size={18} />
                  <span>
                    A Health Expert response will appear here after review and
                    publication.
                  </span>
                </div>
              )}
              {data.latest_analysis?.limitations ? (
                <div className="noticePanel" style={{ marginTop: 18 }}>
                  <Info size={18} />
                  <span>
                    {hideSourceReferences(data.latest_analysis.limitations)}
                  </span>
                </div>
              ) : null}
              <div className="formConsent">
                <label>
                  <input
                    type="checkbox"
                    checked={externalAI}
                    onChange={(e) => setExternalAI(e.target.checked)}
                  />
                  Allow external AI processing for this new analysis (optional)
                </label>
              </div>
              <button
                className="secondaryButton"
                type="button"
                onClick={requestAnalysis}
                disabled={requesting}
                style={{ marginTop: 22 }}
              >
                {requesting ? "Requesting..." : "Request another analysis"}{" "}
                <ArrowRight size={15} />
              </button>
            </section>
          </div>
          <div
            className="workspacePanel workflowJourneyPanel"
            style={{ marginTop: 18 }}
          >
            <WorkflowJourney
              eyebrow="Question path"
              title="AI answer first, professional response next"
              steps={[
                {
                  label: "Question received",
                  detail:
                    "Your question is saved to your private question history.",
                  state: "complete",
                },
                {
                  label: "AI answer",
                  detail: data.latest_analysis?.answer
                    ? "Generated from the approved vaccine information context."
                    : "Waiting for an available analysis provider.",
                  state: data.latest_analysis ? "complete" : "current",
                },
                {
                  label: "Professional response",
                  detail: data.latest_professional_response
                    ? "Published by a Health Expert."
                    : "Waiting for Health Expert review.",
                  state: data.latest_professional_response
                    ? "complete"
                    : "current",
                },
                {
                  label: "Public answer",
                  detail: data.latest_professional_response
                    ? "The professional response is available in the public view."
                    : "Available after professional publication.",
                  state: data.latest_professional_response
                    ? "complete"
                    : "pending",
                },
              ]}
            />
          </div>
        </>
      ) : null}
    </AppShell>
  );
}

export function AssignmentListPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(
    () =>
      api.listAssignments(token, {
        page: 1,
        page_size: 100,
        include_reviewed: true,
      }),
    [token],
    !authLoading && Boolean(token),
  );
  const items = data?.items || [];
  return (
    <AppShell role="reviewer">
      <PageHeader
        eyebrow="Health Expert workspace"
        title="Every narrative deserves a closer look."
        description="Open only narratives assigned to your account, then record a structured outcome or escalate with a clear reason."
      />
      {loading ? <LoadingState label="Loading assignments" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error ? (
        <>
          <div className="workspacePanel">
            <div className="panelHeader">
              <div>
                <h2>Assigned narratives</h2>
                <p>Review access is limited to active assignments.</p>
              </div>
              <span className="pill">
                {data?.total ?? items.length} assigned
              </span>
            </div>
            <Stagger className="dataList">
              {items.length === 0 ? (
                <div className="emptyPanel">
                  <FileText size={24} />
                  <h3>No assignments waiting</h3>
                  <p>Your active assignments will appear here.</p>
                </div>
              ) : (
                items.map((item) => (
                  <StaggerItem key={item.id}>
                    <Link className="dataRow" href={`/assignments/${item.id}`}>
                      <div className="dataRowCopy">
                        <div className="dataRowTitle">
                          {item.narrative?.content?.slice(0, 90) ||
                            "Assigned narrative"}
                        </div>
                        <div className="dataRowMeta">
                          {formatDate(item.updated_at || item.assigned_at)}{" "}
                          <span aria-hidden="true">/</span>{" "}
                          {humanize(
                            item.narrative?.topic || item.review_status,
                          )}
                        </div>
                      </div>
                      <StatusPill tone={statusTone(item.review_status)}>
                        {humanize(item.review_status)}
                      </StatusPill>
                    </Link>
                  </StaggerItem>
                ))
              )}
            </Stagger>
          </div>
          <div style={{ marginTop: 18 }}>
            <StatusLegend />
          </div>
        </>
      ) : null}
    </AppShell>
  );
}

export function AssignmentDetailPage() {
  const params = useParams();
  const assignmentId = routeParam(params, "assignmentId");
  const { token, loading: authLoading } = useAuth();
  const {
    data: assignment,
    loading,
    error,
    reload,
  } = useRemoteData(
    () => api.getAssignment(token, assignmentId),
    [token, assignmentId],
    !authLoading && Boolean(token && assignmentId),
  );
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  const [publicMessage, setPublicMessage] = useState("");
  const [evidence, setEvidence] = useState({
    source_title: "",
    publisher: "",
    url: "",
    relevance: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const [draft, setDraft] = useState(null);
  const latest = assignment?.latest_review;
  function startReview(edit) {
    setSubmitted(false);
    setSubmitError("");
    setDraft({ id: latest.id, edit });
    setOutcome(edit ? latest.outcome : "");
    setNotes(edit ? latest.notes || "" : "");
    setPublicMessage(edit ? latest.public_message || "" : "");
    const first = edit && latest.evidence?.[0];
    setEvidence({
      source_title: first?.source_title || "",
      publisher: first?.publisher || "",
      url: first?.url || "",
      relevance: first?.relevance || "",
    });
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    try {
      const evidenceItems =
        evidence.source_title && evidence.publisher && evidence.relevance
          ? [
              {
                ...evidence,
                url: evidence.url || null,
                accessed_at: new Date().toISOString(),
              },
            ]
          : [];
      if (draft?.edit && latest.evidence?.length) {
        if (evidenceItems.length) {
          evidenceItems[0].publication_date =
            latest.evidence[0].publication_date;
          evidenceItems[0].accessed_at = latest.evidence[0].accessed_at;
        }
        evidenceItems.push(
          ...latest.evidence
            .slice(1)
            .map(({ id, created_at, ...item }) => item),
        );
      }
      await api.submitReview(token, assignmentId, {
        outcome,
        previous_review_id: draft?.id,
        notes: notes || null,
        public_message: publicMessage || null,
        evidence: evidenceItems,
      });
      setDraft(null);
      setSubmitted(true);
      reload();
    } catch (submitRequestError) {
      setSubmitError(getApiErrorMessage(submitRequestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell role="reviewer">
      {loading ? <LoadingState label="Loading assigned narrative" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error && assignment ? (
        <>
          <PageHeader
            eyebrow="Assigned review"
            title={
              assignment.narrative?.content?.slice(0, 80) ||
              "Assigned narrative"
            }
            description="This narrative is available because it is actively assigned to your account."
            actions={
              <Link
                className="secondaryButton"
                href={`/assignments/${assignmentId}/history`}
              >
                Review history <ArrowRight size={16} />
              </Link>
            }
          />
          <div className="detailGrid">
            <section className="quotePanel">
              <span className="pill dark">
                {humanize(assignment.review_status)}
              </span>
              <blockquote>
                “
                {assignment.narrative?.content ||
                  "Narrative content is unavailable for this assignment."}
                ”
              </blockquote>
              <figcaption>
                {formatDate(assignment.assigned_at)}{" "}
                <span aria-hidden="true">/</span>{" "}
                {humanize(assignment.narrative?.language)}
              </figcaption>
            </section>
            <section className="workspacePanel">
              {submitted && <p role="status">Review saved.</p>}
              {latest && !draft ? (
                <>
                  <div className="panelHeader">
                    <h2>{humanize(latest.outcome)}</h2>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        className="secondaryButton"
                        aria-label="Edit review"
                        title="Edit review"
                        onClick={() => startReview(true)}
                      >
                        <SquarePen size={18} />
                      </button>
                      <button
                        className="secondaryButton"
                        aria-label="New review"
                        title="New review"
                        onClick={() => startReview(false)}
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>
                  <p>{latest.public_message}</p>
                  {latest.notes && <p>Internal notes · {latest.notes}</p>}
                </>
              ) : (
                <>
                  {draft && (
                    <p>
                      This decision replaces the previous one. Earlier reviews
                      stay in history.
                    </p>
                  )}
                  <div className="panelHeader">
                    <div>
                      <h2>Record a decision</h2>
                      <p>
                        Use the approved outcomes and keep the public message
                        separate.
                      </p>
                    </div>
                    <ShieldCheck size={20} color="var(--accent)" />
                  </div>
                  <form className="authForm" onSubmit={submit}>
                    {submitError ? (
                      <div className="formError" role="alert">
                        {submitError}
                      </div>
                    ) : null}
                    <label className="formField">
                      <span className="formLabel">Outcome</span>
                      <select
                        className="formSelect"
                        value={outcome}
                        onChange={(event) => setOutcome(event.target.value)}
                        required
                      >
                        <option value="" disabled>
                          Select an outcome
                        </option>
                        <option value="needs_further_review">
                          Needs further review
                        </option>
                        <option value="evidence_supports_claim">
                          Evidence supports the claim
                        </option>
                        <option value="evidence_does_not_support_claim">
                          Evidence does not support the claim
                        </option>
                        <option value="insufficient_evidence">
                          Insufficient evidence
                        </option>
                      </select>
                    </label>
                    <label className="formField">
                      <span className="formLabel">Review notes</span>
                      <textarea
                        className="formTextarea"
                        style={{ minHeight: 130 }}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Add concise notes for the internal review record."
                      />
                    </label>
                    <label className="formField">
                      <span className="formLabel">Public message</span>
                      <textarea
                        className="formTextarea"
                        style={{ minHeight: 120 }}
                        value={publicMessage}
                        onChange={(event) =>
                          setPublicMessage(event.target.value)
                        }
                        placeholder="Write only the approved message that may be shared publicly."
                      />
                    </label>
                    <div className="sectionRule">
                      <p className="sectionLabel">
                        Evidence reference{" "}
                        <span className="formHint">(optional)</span>
                      </p>
                    </div>
                    <label className="formField">
                      <span className="formLabel">Source title</span>
                      <input
                        className="formInput"
                        value={evidence.source_title}
                        onChange={(event) =>
                          setEvidence((current) => ({
                            ...current,
                            source_title: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <div className="formFieldRow">
                      <label className="formField">
                        <span className="formLabel">Publisher</span>
                        <input
                          className="formInput"
                          value={evidence.publisher}
                          onChange={(event) =>
                            setEvidence((current) => ({
                              ...current,
                              publisher: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <label className="formField">
                        <span className="formLabel">Source URL</span>
                        <input
                          className="formInput"
                          type="url"
                          value={evidence.url}
                          onChange={(event) =>
                            setEvidence((current) => ({
                              ...current,
                              url: event.target.value,
                            }))
                          }
                          placeholder="https://..."
                        />
                      </label>
                    </div>
                    <label className="formField">
                      <span className="formLabel">Why it is relevant</span>
                      <textarea
                        className="formTextarea"
                        style={{ minHeight: 90 }}
                        value={evidence.relevance}
                        onChange={(event) =>
                          setEvidence((current) => ({
                            ...current,
                            relevance: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <button
                      className="primaryButton"
                      type="submit"
                      disabled={submitting}
                    >
                      {submitting ? "Submitting..." : "Submit review"}{" "}
                      <Send size={16} />
                    </button>
                  </form>
                </>
              )}
            </section>
          </div>
        </>
      ) : null}
    </AppShell>
  );
}

export function AssignmentHistoryPage() {
  const params = useParams();
  const assignmentId = routeParam(params, "assignmentId");
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(
    () =>
      api.getReviewHistory(token, assignmentId, { page: 1, page_size: 100 }),
    [token, assignmentId],
    !authLoading && Boolean(token && assignmentId),
  );
  const items = data?.items || [];
  return (
    <AppShell role="reviewer">
      <PageHeader
        eyebrow="Review history"
        title="A record of decisions and changes."
        description="Immutable review records keep the assignment context visible."
      />
      {loading ? <LoadingState label="Loading review history" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error ? (
        <div className="workspacePanel tablePanel">
          <div className="tableWrap">
            <table className="dataTable">
              <thead>
                <tr>
                  <th>Outcome</th>
                  <th>Notes</th>
                  <th>Reviewed</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="3">No review history yet.</td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <StatusPill tone={statusTone(item.outcome)}>
                          {humanize(item.outcome)}
                        </StatusPill>
                      </td>
                      <td>
                        {[item.public_message, item.notes]
                          .filter(Boolean)
                          .join(" · ") || "No note"}
                      </td>
                      <td>{formatDate(item.reviewed_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}

export function QuestionReviewListPage() {
  const { token, loading: authLoading } = useAuth();
  const [page, setPage] = useState(0);
  const { data, loading, error, reload } = useRemoteData(
    () => api.listQuestionReviewQueue(token, { offset: page * 25, limit: 26 }),
    [token, page],
    !authLoading && Boolean(token),
  );
  return (
    <AppShell role="reviewer">
      <FaqSection scope="review" />
      <PageHeader
        eyebrow="Professional questions"
        title="Review AI answers"
        description="Add a note for the person who asked or publish a separate professional response."
      />
      {loading ? <LoadingState label="Loading question review queue" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error ? (
        <div className="workspacePanel">
          <div className="dataList">
            {!data || data.length === 0 ? (
              <div className="emptyPanel">
                <MessageCircle size={24} />
                <h3>No questions waiting</h3>
                <p>The professional question queue is clear.</p>
              </div>
            ) : (
              data.slice(0, 25).map((item) => (
                <Link
                  className="dataRow"
                  href={`/question-review/${item.question.id}`}
                  key={item.question.id}
                >
                  <div className="dataRowCopy">
                    <div className="dataRowTitle">{item.question.content}</div>
                    <div className="dataRowMeta">
                      {formatDate(item.question.created_at)}{" "}
                      <span aria-hidden="true">/</span>{" "}
                      {humanize(
                        item.latest_analysis?.status || "awaiting response",
                      )}
                    </div>
                  </div>
                  <StatusPill tone={item.reviewed_at ? "success" : "warning"}>
                    {item.reviewed_at ? "Reviewed" : "Awaiting review"}
                  </StatusPill>
                </Link>
              ))
            )}
          </div>
          <QuestionPages
            page={page}
            setPage={setPage}
            more={data?.length > 25}
          />
        </div>
      ) : null}
    </AppShell>
  );
}

export function QuestionReviewDetailPage() {
  const params = useParams();
  const questionId = routeParam(params, "questionId");
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(
    () => api.getQuestionForReview(token, questionId),
    [token, questionId],
    !authLoading && Boolean(token && questionId),
  );
  const [response, setResponse] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [submitError, setSubmitError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setSubmitError("");
    try {
      await api.publishProfessionalResponse(token, questionId, { response });
      setSaved(true);
      reload();
    } catch (requestError) {
      setSubmitError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  const question = data?.question;
  return (
    <AppShell role="reviewer">
      {loading ? <LoadingState label="Loading question review" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error && question ? (
        <>
          <PageHeader
            eyebrow="Question review"
            title={question.content}
            description="Add a note directly to the AI answer. You can also publish a separate response."
          />
          <div className="detailGrid">
            <section className="quotePanel">
              <span className="pill dark">
                {data.reviewed_at ? "Reviewed" : "Awaiting review"}
              </span>
              <blockquote>“{question.content}”</blockquote>
              <figcaption>
                {formatDate(question.created_at)}{" "}
                <span aria-hidden="true">/</span> {humanize(question.language)}
              </figcaption>
            </section>
            <section className="workspacePanel">
              <div className="panelHeader">
                <div>
                  <h2>AI-assisted context</h2>
                  <p>
                    Review the answer below and add any corrections or
                    clarifications.
                  </p>
                </div>
                <ShieldCheck size={20} color="var(--accent)" />
              </div>
              {data.latest_analysis?.answer ? (
                <div
                  className="responseBlock"
                  style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}
                >
                  <AssistantAnswer answer={data.latest_analysis.answer} />
                  <AnswerReview
                    key={data.latest_analysis.id}
                    detail={data}
                    token={token}
                    expert
                    reload={reload}
                  />
                  {data.latest_analysis.explanation ? (
                    <p className="formHint" style={{ marginTop: 14 }}>
                      {hideSourceReferences(data.latest_analysis.explanation)}
                    </p>
                  ) : null}
                  {data.latest_analysis.limitations ? (
                    <div className="noticePanel" style={{ marginTop: 16 }}>
                      <Info size={18} />
                      <span>
                        {hideSourceReferences(data.latest_analysis.limitations)}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="bodyCopy">
                  No AI answer is available. Review the question and approved
                  evidence directly.
                </p>
              )}
              <div className="responseBlock">
                <div className="panelHeader">
                  <div>
                    <h2>Separate public response (optional)</h2>
                    <p>
                      This is the response the question owner and public page
                      will receive.
                    </p>
                  </div>
                  <MessageCircle size={20} color="var(--accent)" />
                </div>
                <form className="authForm" onSubmit={submit}>
                  {submitError ? (
                    <div className="formError" role="alert">
                      {submitError}
                    </div>
                  ) : null}
                  <textarea
                    className="formTextarea"
                    value={response}
                    onChange={(event) => setResponse(event.target.value)}
                    placeholder="Write a clear professional response..."
                    required
                    maxLength={10000}
                  />
                  {saved ? (
                    <div className="formNotice">
                      <CheckCircle2 size={17} />
                      <span>Response published.</span>
                    </div>
                  ) : null}
                  <button
                    className="primaryButton"
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? "Publishing..." : "Publish response"}{" "}
                    <Send size={16} />
                  </button>
                </form>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </AppShell>
  );
}

export function AnalysisPage({ view = "overview" }) {
  const { user, token, loading: authLoading } = useAuth();
  const allowed = user?.role === "chw" || user?.role === "reviewer";
  const enabled = !authLoading && Boolean(token) && allowed;
  const isOverview = view === "overview";
  const { data, loading, error, reload } = useRemoteData(
    () => {
      if (isOverview)
        return Promise.all([
          api.getAnalysisDatasetSummary(token),
          api.getAnalysisModel(token),
        ]).then(([dataset, model]) => ({ dataset, model }));
      if (view === "global")
        return api.getGlobalAnalysisExplanation(token, { top_k: 10 });
      if (view === "about") return api.getAnalysisModel(token);
      if (view === "results") {
        try {
          return Promise.resolve(currentDraft(token)?.result || null);
        } catch {
          return Promise.resolve(null);
        }
      }
      if (view === "explanation") return loadLocalExplanation(token);
      return Promise.resolve(null);
    },
    [token, view],
    enabled,
  );
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (view !== "prediction" || typeof window === "undefined") return;
    setText(currentDraft(token)?.text || "");
  }, [view, token]);

  async function submitPrediction(event) {
    event.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    try {
      const result = await api.predictAnalysis(token, { text, top_k: 10 });
      saveDraft(token, text, result);
      router.push("/analysis/results");
    } catch (requestError) {
      setSubmitError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell role="reviewer">
      <PageHeader
        eyebrow="Analysis workspace"
        title={
          isOverview
            ? "See the model without losing the human context."
            : view === "prediction"
              ? "Analyze a narrative"
              : "Model explanation"
        }
        description="Results are model linked associations for authorized research use. They are not medical advice, verified truth, or causation."
      />
      {!authLoading && user && !allowed ? (
        <EmptyWorkspace
          title="Analysis is not part of your role"
          description="The analysis API is limited to Community Health Workers and Health Experts. Continue with your narratives, questions, or approved resources."
          action="Return to your workspace"
          href="/workspace"
        />
      ) : null}
      {allowed ? (
        <div className="analysisLayout">
          <nav className="analysisNav" aria-label="Analysis navigation">
            <Link
              className={`analysisNavLink${isOverview ? " active" : ""}`}
              href="/analysis"
            >
              <Icon name="analysis" size={16} /> Overview
            </Link>
            <Link
              className={`analysisNavLink${view === "prediction" ? " active" : ""}`}
              href="/analysis/prediction"
            >
              Prediction
            </Link>
            <Link
              className={`analysisNavLink${view === "results" ? " active" : ""}`}
              href="/analysis/results"
            >
              <Icon name="activity" size={16} /> Results
            </Link>
            <Link
              className={`analysisNavLink${view === "explanation" ? " active" : ""}`}
              href="/analysis/explanation"
            >
              <Icon name="info" size={16} /> Local explanation
            </Link>
            <Link
              className={`analysisNavLink${view === "global" ? " active" : ""}`}
              href="/analysis/global-explanation"
            >
              <Icon name="barChart" size={16} /> Global explanation
            </Link>
            <Link
              className={`analysisNavLink${view === "about" ? " active" : ""}`}
              href="/analysis/about"
            >
              <Icon name="help" size={16} /> About this model
            </Link>
          </nav>
          <div className="analysisContent">
            {loading ? <LoadingState label="Loading analysis data" /> : null}
            {error ? <ErrorState error={error} onRetry={reload} /> : null}
            {!loading && !error && isOverview ? (
              <AnalysisOverview data={data} />
            ) : null}
            {!loading && !error && view === "prediction" ? (
              <div className="workspacePanel analysisFormPanel">
                <div className="panelHeader">
                  <div>
                    <h2>Submit text for analysis</h2>
                    <p>
                      Keep the text bounded and remove unnecessary personal
                      information.
                    </p>
                  </div>
                  <FileText size={20} color="var(--accent)" />
                </div>
                <form className="authForm" onSubmit={submitPrediction}>
                  {submitError ? (
                    <div className="formError" role="alert">
                      {submitError}
                    </div>
                  ) : null}
                  <label className="formField">
                    <span className="formLabel">Narrative text</span>
                    <textarea
                      className="formTextarea"
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      maxLength={5000}
                      required
                      placeholder="Paste the text you are authorized to analyze..."
                    />
                  </label>
                  <div className="formHint">
                    Maximum 5,000 characters. Submitted text is not included in
                    shareable reports.
                  </div>
                  <button
                    className="primaryButton"
                    type="submit"
                    disabled={submitting}
                  >
                    {submitting ? "Analyzing..." : "Run analysis"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </form>
              </div>
            ) : null}
            {!loading && !error && view === "results" ? (
              <AnalysisResultView data={data} view="results" />
            ) : null}
            {!loading && !error && view === "explanation" ? (
              <AnalysisResultView data={data} view="explanation" />
            ) : null}
            {!loading && !error && view === "global" ? (
              <GlobalExplanationView data={data} />
            ) : null}
            {!loading && !error && view === "about" ? (
              <ModelAboutView data={data} />
            ) : null}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}

async function loadLocalExplanation(token) {
  if (typeof window === "undefined") return null;
  const text = currentDraft(token)?.text;
  if (!text) return null;
  return api.getLocalAnalysisExplanation(token, { text, top_k: 10 });
}

function AnalysisOverview({ data }) {
  const dataset = data?.dataset;
  const model = data?.model;
  return (
    <>
      <div className="analysisIntroPanel">
        <span className="pill dark">Research boundary</span>
        <h2>Understand the signal. Keep the decision human.</h2>
        <p>
          {model?.responsible_use ||
            "Model-linked associations are available only for approved analytical use."}
        </p>
      </div>
      <div className="workspaceGrid">
        <section className="workspacePanel">
          <div className="panelHeader">
            <div>
              <h2>Dataset summary</h2>
              <p>{dataset?.dataset_version || "Approved artifact"}</p>
            </div>
            <CheckCircle2 size={20} color="var(--success)" />
          </div>
          <div className="detailFacts">
            <div className="factRow">
              <span>Records</span>
              <strong>{dataset?.record_count ?? "-"}</strong>
            </div>
            <div className="factRow">
              <span>Splits</span>
              <strong>
                {Object.entries(dataset?.split_counts || {})
                  .map(([key, value]) => `${key}: ${value}`)
                  .join(" / ") || "-"}
              </strong>
            </div>
            <div className="factRow">
              <span>Labels</span>
              <strong>{dataset?.labels?.length ?? 0}</strong>
            </div>
            <div className="factRow">
              <span>Dataset version</span>
              <strong>{dataset?.dataset_version || "-"}</strong>
            </div>
          </div>
        </section>
        <section className="workspacePanel dark">
          <div className="panelHeader">
            <div>
              <h2>Model status</h2>
              <p>{model?.model_version || "Prototype artifact"}</p>
            </div>
            <ShieldCheck size={20} color="#f4c1a5" />
          </div>
          <p
            className="bodyCopy"
            style={{ color: "var(--workspace-secondary)" }}
          >
            {model?.selected_model || "Approved model"} /{" "}
            {model?.explanation_method || "Explanation method unavailable"}
          </p>
          <Link
            className="darkButton"
            href="/analysis/prediction"
            style={{ marginTop: 24 }}
          >
            Try a prediction <ArrowRight size={16} />
          </Link>
        </section>
      </div>
    </>
  );
}

function AnalysisResultView({ data, view }) {
  if (!data)
    return (
      <EmptyWorkspace
        title="No analysis result yet"
        description="Run a prediction first. The result stays in this browser session and is not fabricated when the API is unavailable."
        action="Run a prediction"
        href="/analysis/prediction"
      />
    );
  const labels =
    view === "explanation" ? data.explanations || [] : data.predictions || [];
  return (
    <div className="workspacePanel">
      <div className="panelHeader">
        <div>
          <h2>
            {view === "results"
              ? "Analysis results"
              : "Local feature explanation"}
          </h2>
          <p>
            {data.model_version} / {data.explanation_method || "Model output"}
          </p>
        </div>
        <span className="pill warning">Association only</span>
      </div>
      <div className="scoreGrid">
        {labels.map((item) => (
          <ScoreCard
            key={item.label}
            label={item.label}
            value={`${Math.round((item.model_score_probability || 0) * 100)}%`}
            width={`${Math.round((item.model_score_probability || 0) * 100)}%`}
          />
        ))}
      </div>
      {view === "explanation" ? (
        <div className="explanationList">
          {labels.map((item) => (
            <section className="workspacePanel" key={item.label}>
              <div className="panelHeader">
                <h3>{item.label}</h3>
                <span className="pill">
                  {item.contributions?.length || 0} features
                </span>
              </div>
              <div className="dataList">
                {(item.contributions || []).map((contribution) => (
                  <div
                    className="dataRow"
                    key={`${item.label}-${contribution.rank}-${contribution.feature}`}
                  >
                    <div className="dataRowCopy">
                      <div className="dataRowTitle">{contribution.feature}</div>
                      <div className="dataRowMeta">
                        {humanize(contribution.direction)} / SHAP{" "}
                        {contribution.shap_value.toFixed(3)}
                      </div>
                    </div>
                    <strong>
                      {Math.round(contribution.model_score_probability * 100)}%
                    </strong>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
      <div className="noticePanel" style={{ marginTop: 22 }}>
        <Info size={18} />
        <span>
          {data.responsible_use ||
            data.limitations?.join(" ") ||
            "These values are not calibrated confidence and should not be used alone to decide what is true or medically appropriate."}
        </span>
      </div>
    </div>
  );
}

function GlobalExplanationView({ data }) {
  if (!data)
    return (
      <EmptyWorkspace
        title="No global explanation available"
        description="The analysis API did not return a global explanation artifact."
      />
    );
  return (
    <div className="workspacePanel">
      <div className="panelHeader">
        <div>
          <h2>Global feature contributions</h2>
          <p>
            {data.rows_explained} rows explained / {data.feature_count} features
          </p>
        </div>
        <span className="pill">{data.explanation_method}</span>
      </div>
      <div className="dataList">
        {(data.labels || [])
          .flatMap((label) =>
            (label.top_features || [])
              .slice(0, 5)
              .map((feature) => ({ ...feature, label: label.label })),
          )
          .map((feature) => (
            <div
              className="dataRow"
              key={`${feature.label}-${feature.rank}-${feature.feature}`}
            >
              <div className="dataRowCopy">
                <div className="dataRowTitle">{feature.feature}</div>
                <div className="dataRowMeta">
                  {feature.label} / rank {feature.rank} / present in{" "}
                  {Math.round(feature.nonzero_fraction * 100)}% of rows
                </div>
              </div>
              <strong>{feature.mean_abs_shap.toFixed(3)}</strong>
            </div>
          ))}
      </div>
      <div className="noticePanel" style={{ marginTop: 22 }}>
        <Info size={18} />
        <span>{data.responsible_use || data.limitations?.join(" ")}</span>
      </div>
    </div>
  );
}

function ModelAboutView({ data }) {
  return (
    <div className="workspacePanel">
      <div className="panelHeader">
        <div>
          <h2>About this model</h2>
          <p>Read the limits before reading the score.</p>
        </div>
        <Info size={20} color="var(--accent)" />
      </div>
      <div className="detailFacts">
        <div className="factRow">
          <span>Model version</span>
          <strong>{data?.model_version || "-"}</strong>
        </div>
        <div className="factRow">
          <span>Task</span>
          <strong>{data?.task || "-"}</strong>
        </div>
        <div className="factRow">
          <span>Selected model</span>
          <strong>{data?.selected_model || "-"}</strong>
        </div>
        <div className="factRow">
          <span>Explanation method</span>
          <strong>{data?.explanation_method || "-"}</strong>
        </div>
      </div>
      <p className="bodyCopy" style={{ marginTop: 24 }}>
        {data?.responsible_use ||
          "This model supports an approved research workflow. Feature contributions describe associations in model score space; they do not prove causation, misinformation, health risk, or the right action for an individual."}
      </p>
      <div className="noticePanel" style={{ marginTop: 18 }}>
        <Info size={18} />
        <span>
          {data?.limitations?.join(" ") ||
            "Use qualified human review for every decision."}
        </span>
      </div>
    </div>
  );
}

function ScoreCard({ label, value, width }) {
  return (
    <div className="scoreCard">
      <div className="scoreCardHeader">
        <span>{label}</span>
        <ShieldCheck size={15} color="var(--accent)" />
      </div>
      <strong className="scoreCardValue">{value}</strong>
      <div className="scoreTrack">
        <div className="scoreFill" style={{ width }} />
      </div>
    </div>
  );
}
