"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, ClipboardList, FilePlus2, ListChecks, MessageCircle, ShieldCheck, Users } from "lucide-react";

import { useAuth } from "../auth/AuthProvider";
import { api } from "../../lib/api";
import { formatDate, humanize, statusTone } from "../../lib/format";
import { AppShell } from "../app/AppShell";
import { MetricCard } from "../app/MetricCard";
import { PageHeader } from "../app/PageHeader";
import { RecentNarratives, StatusLegend } from "../app/WorkspacePanels";
import { Reveal, Stagger, StaggerItem } from "../motion/Reveal";
import { ErrorState, LoadingState, useRemoteData } from "../app/RemoteState";

export function DashboardPage({ role = "community" }) {
  const { user, token, loading: authLoading } = useAuth();
  const actualRole = user?.role || role;
  const isReviewer = actualRole === "reviewer";
  const isAdmin = actualRole === "administrator";
  const isChw = actualRole === "chw";
  const { data, loading, error, reload } = useRemoteData(
    () => {
      if (isAdmin) return api.getAdminDashboardSummary(token);
      if (isReviewer) return api.listAssignments(token, { page: 1, page_size: 5 });
      return api.getPersonalDashboardSummary(token);
    },
    [token, actualRole],
    !authLoading && Boolean(token),
  );
  const copy = isAdmin
    ? { heading: "Keep the platform accountable.", description: "Oversee accounts, invitations, content, assignments, and audit activity." }
    : isReviewer
      ? { heading: "Every narrative deserves a closer look.", description: "Review assigned narratives with context, evidence, and human oversight." }
      : isChw
        ? { heading: "Listen. Understand. Share.", description: "Turn real community conversations into clearer, more responsible follow up." }
        : { heading: "Your VaxInfo space", description: "Keep your questions, narratives, and trusted resources close at hand." };
  const roleMetrics = getDashboardMetrics(actualRole, data);
  const firstName = user?.full_name?.split(" ")[0] || "there";

  return (
    <AppShell role={actualRole}>
      <PageHeader
        eyebrow={isAdmin ? "Administrator workspace" : isReviewer ? "Health expert workspace" : "Workspace overview"}
        title={`Welcome back, ${firstName}.`}
        description={copy.description}
        actions={(
          <>
            {isReviewer ? <Link className="primaryButton" href="/assignments">Open assignments <ArrowRight size={16} /></Link> : null}
            {isAdmin ? <Link className="primaryButton" href="/admin">Open administration <ArrowRight size={16} /></Link> : null}
            {!isReviewer && !isAdmin ? <Link className="primaryButton" href="/narratives/new"><FilePlus2 size={16} /> New narrative</Link> : null}
          </>
        )}
      />
      {loading ? <LoadingState label="Loading your workspace" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error ? <>
      <Stagger className="metricGrid">
        {roleMetrics.map((metric) => (
          <StaggerItem key={metric.label}><MetricCard {...metric} /></StaggerItem>
        ))}
      </Stagger>
      <div className="dashboardGrid">
        <div className="dashboardColumn">
          <Reveal>
            {isReviewer ? <ReviewerPanel items={data?.items || []} /> : isAdmin ? <AdminPanel summary={data} /> : <RecentNarratives items={data?.recent_narratives || []} />}
          </Reveal>
          <Reveal delay={0.06}><DashboardPulse role={actualRole} data={data} /></Reveal>
        </div>
        <div className="dashboardColumn">
          <DashboardQuickActions role={actualRole} />
        </div>
      </div>
      <div style={{ marginTop: 18 }}>
        <Reveal><StatusLegend /></Reveal>
      </div>
      </> : null}
    </AppShell>
  );
}

function DashboardPulse({ role, data }) {
  const items = getPulseItems(role, data);
  const max = Math.max(...items.map((item) => item.value), 1);
  const isWeekly = items.length === 7;
  const todayLabel = isWeekly ? (data?.activity_today_label || "Today") : "Current";
  const headlineValue = isWeekly ? (data?.activity_today_value ?? 0) : (items[0]?.value ?? 0);
  const rangeLabel = isWeekly ? (data?.activity_range || "This week") : "Current activity";
  const currentShortLabel = todayLabel.slice(0, 3);

  return (
    <section className="workspacePanel dashboardAnalytics">
      <div className="panelHeader analyticsHeader">
        <div className="analyticsHeading">
          <h2 className="srOnly">Workflow activity</h2>
          <span className="analyticsToday">{todayLabel}</span>
          <div className="analyticsHeadlineValue">{headlineValue}<span> submissions</span></div>
        </div>
        <div className="analyticsRange" aria-label={`Activity range: ${rangeLabel}`}>
          <span className="analyticsRangeButton"><ChevronLeft size={15} /></span>
          <span>{rangeLabel}</span>
          <span className="analyticsRangeButton"><ChevronRight size={15} /></span>
        </div>
      </div>
      <div className="analyticsChart" aria-label={`Workflow activity for ${rangeLabel}`}>
        {items.map((item) => (
          <div className={`analyticsColumn ${item.label === currentShortLabel ? "isToday" : ""}`} key={item.label}>
            <div className="analyticsBarTrack"><span className={`analyticsBarFill ${item.tone || ""}`} style={{ height: `${Math.max((item.value / max) * 100, item.value ? 8 : 0)}%` }} /></div>
            <span className="analyticsLabel">{item.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DashboardQuickActions({ role }) {
  const actions = role === "administrator"
    ? [
        { label: "Administration", href: "/admin", icon: ShieldCheck },
        { label: "Manage users", href: "/admin/users", icon: Users },
        { label: "Review content", href: "/admin/content", icon: BookOpen },
      ]
    : role === "reviewer"
      ? [
          { label: "Assignments", href: "/assignments", icon: ClipboardList },
          { label: "Question review", href: "/question-review", icon: MessageCircle },
          { label: "Review history", href: "/assignments", icon: ListChecks },
        ]
      : [
          { label: "Ask a question", href: "/questions", icon: MessageCircle },
          { label: "New narrative", href: "/narratives/new", icon: FilePlus2 },
          { label: "Track a narrative", href: "/narratives/track", icon: ListChecks },
          { label: "Vaccine information", href: "/vaccine-info", icon: BookOpen },
        ];

  return (
    <section className="workspacePanel quickActions">
      <div className="panelHeader"><h2>Quick actions</h2></div>
      <div className="quickActionList">
        {actions.map(({ label, href, icon: ActionIcon }) => (
          <Link className="quickAction" href={href} key={href}>
            <span className="quickActionIcon"><ActionIcon size={17} /></span>
            <span>{label}</span>
            <ArrowRight size={15} />
          </Link>
        ))}
      </div>
    </section>
  );
}

function getPulseItems(role, data) {
  if (role === "administrator") {
    return [
      { label: "Active accounts", value: data?.users?.active ?? 0, tone: "blue" },
      { label: "Narratives", value: data?.platform?.total_narratives ?? 0, tone: "orange" },
      { label: "Review completion", value: data?.platform?.review_completion_rate ?? 0, tone: "green" },
    ];
  }
  if (role === "reviewer") {
    const items = data?.items || [];
    return [
      { label: "Assigned", value: data?.total ?? items.length, tone: "blue" },
      { label: "Pending", value: items.filter((item) => String(item.review_status).includes("pending")).length, tone: "orange" },
      { label: "In progress", value: items.filter((item) => String(item.review_status).includes("in_review")).length, tone: "green" },
    ];
  }
  if (Array.isArray(data?.activity_by_day) && data.activity_by_day.length === 7) {
    return data.activity_by_day.map((item) => ({ ...item, tone: "blue" }));
  }
  return [
    { label: "Submitted", value: data?.activity?.submitted ?? 0, tone: "blue" },
    { label: "Under review", value: data?.activity?.under_review ?? 0, tone: "orange" },
    { label: "Reviewed", value: data?.activity?.reviewed ?? 0, tone: "green" },
  ];
}

function getDashboardMetrics(role, data) {
  if (role === "administrator") {
    return [
      { label: "Total accounts", value: data?.users?.total ?? "-", icon: "users" },
      { label: "Active accounts", value: data?.users?.active ?? "-", icon: "users" },
      { label: "Total narratives", value: data?.platform?.total_narratives ?? "-", icon: "file" },
      { label: "Review completion", value: data ? `${data.platform?.review_completion_rate ?? 0}%` : "-", icon: "check" },
    ];
  }
  if (role === "reviewer") {
    const items = data?.items || [];
    return [
      { label: "Assigned narratives", value: data?.total ?? items.length, icon: "clipboard" },
      { label: "Pending reviews", value: items.filter((item) => String(item.review_status).includes("pending")).length, icon: "clock" },
      { label: "In progress", value: items.filter((item) => String(item.review_status).includes("in_review")).length, icon: "edit" },
      { label: "Visible on this page", value: items.length, icon: "file" },
    ];
  }
  return [
    { label: "Submitted narratives", value: data?.activity?.submitted ?? "-", icon: "file" },
    { label: "Under review", value: data?.activity?.under_review ?? "-", icon: "clock" },
    { label: "Reviewed", value: data?.activity?.reviewed ?? "-", icon: "check" },
    { label: "Recent records", value: data?.recent_narratives?.length ?? "-", icon: "book" },
  ];
}

function ReviewerPanel({ items }) {
  return (
    <section className="workspacePanel">
      <div className="panelHeader">
        <div><h2>Recent review activity</h2><p>Assigned work stays inside your review boundary.</p></div>
        <Link className="panelLink" href="/assignments">View all <ArrowRight size={15} /></Link>
      </div>
        <div className="dataList">
          {items.length === 0 ? <div className="emptyPanel"><p>No assignments are waiting for you.</p></div> : items.map((item) => <Link className="dataRow" href={`/assignments/${item.id}`} key={item.id}><div className="dataRowCopy"><div className="dataRowTitle">{item.narrative?.content?.slice(0, 72) || "Assigned narrative"}</div><div className="dataRowMeta">{item.updated_at || item.assigned_at ? new Date(item.updated_at || item.assigned_at).toLocaleString() : "Recently assigned"} <span aria-hidden="true">/</span> {humanize(item.review_status || item.status)}</div></div><span className={`pill ${statusTone(item.review_status || item.status)}`}>{humanize(item.review_status || item.status)}</span></Link>)}
        </div>
    </section>
  );
}

function AdminPanel({ summary }) {
  return (
    <section className="workspacePanel dark">
      <div className="panelHeader">
        <div><h2>Platform overview</h2><p>Last 30 days</p></div>
        <ShieldCheck size={21} color="#f4c1a5" />
      </div>
       <div className="previewBars" aria-label="Administrator overview">
         <div className="previewBarLine"><span>Accounts</span><span className="previewBarTrack"><span className="previewBarFill" style={{ width: `${Math.min(100, (summary?.users?.active || 0) * 4)}%` }} /></span><strong>{summary?.users?.active ?? "-"}</strong></div>
         <div className="previewBarLine"><span>Narratives</span><span className="previewBarTrack"><span className="previewBarFill" style={{ width: `${Math.min(100, (summary?.platform?.total_narratives || 0) * 2)}%` }} /></span><strong>{summary?.platform?.total_narratives ?? "-"}</strong></div>
         <div className="previewBarLine"><span>Reviews</span><span className="previewBarTrack"><span className="previewBarFill" style={{ width: `${summary?.platform?.review_completion_rate || 0}%` }} /></span><strong>{summary?.platform?.review_completion_rate ?? 0}%</strong></div>
      </div>
      <div className="buttonRow" style={{ marginTop: 28 }}><Link className="darkButton" href="/admin/users">Manage accounts <ArrowRight size={16} /></Link></div>
    </section>
  );
}

export function NarrativeListPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(
    () => api.listNarratives(token, { page: 1, page_size: 100 }),
    [token],
    !authLoading && Boolean(token),
  );
  const items = data?.items || [];
  return (
    <AppShell role="community">
      <PageHeader eyebrow="My narratives" title="Keep the thread." description="Review what you have submitted, what is in review, and what needs your next step." actions={<Link className="primaryButton" href="/narratives/new"><FilePlus2 size={16} /> New narrative</Link>} />
      {loading ? <LoadingState label="Loading your narratives" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error ? <>
      <div className="workspacePanel">
        <div className="panelHeader"><div><h2>All narratives</h2><p>Owner scoped records and status information.</p></div><span className="pill">{data?.total ?? items.length} total</span></div>
        <div className="dataList">
          {items.length === 0 ? <div className="emptyPanel"><FilePlus2 size={24} /><h3>No narratives yet</h3><p>Record the next community conversation when you are ready.</p><Link className="primaryButton" href="/narratives/new" style={{ marginTop: 18 }}>New narrative <ArrowRight size={15} /></Link></div> : items.map((item) => <Link className="dataRow" href={`/narratives/${item.id}`} key={item.id}><div className="dataRowCopy"><div className="dataRowTitle">{item.content?.slice(0, 80) || "Untitled narrative"}</div><div className="dataRowMeta">{formatDate(item.updated_at || item.submitted_at)} <span aria-hidden="true">/</span> v{item.version}</div></div><span className={`pill ${statusTone(item.review_status || item.status)}`}>{humanize(item.review_status || item.status)}</span></Link>)}
        </div>
      </div>
      </> : null}
    </AppShell>
  );
}

export function NarrativeDetailPage() {
  const params = useParams();
  const narrativeId = Array.isArray(params?.narrativeId) ? params.narrativeId[0] : params?.narrativeId;
  const { token, loading: authLoading } = useAuth();
  const { data: narrative, loading, error, reload } = useRemoteData(
    () => api.getNarrative(token, narrativeId),
    [token, narrativeId],
    !authLoading && Boolean(token && narrativeId),
  );
  return (
    <AppShell role="community">
      {loading ? <LoadingState label="Loading narrative" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error && narrative ? <>
        <PageHeader eyebrow="Narrative detail" title={narrative.content?.slice(0, 72) || "Narrative detail"} description="Owner view keeps status and history available without exposing internal review notes." actions={<Link className="secondaryButton" href={`/narratives/${narrative.id}/history`}>View history <ArrowRight size={16} /></Link>} />
        <div className="detailGrid">
          <section className="quotePanel"><span className={`pill dark`}>{humanize(narrative.review_status || narrative.status)}</span><blockquote>“{narrative.content}”</blockquote><figcaption>{humanize(narrative.language)} <span aria-hidden="true">/</span> Version {narrative.version} <span aria-hidden="true">/</span> {formatDate(narrative.submitted_at)}</figcaption></section>
          <section className="workspacePanel"><div className="panelHeader"><div><h2>Next step</h2><p>Keep your view focused.</p></div><BookOpen size={20} color="var(--accent)" /></div><p className="bodyCopy">Your narrative status is {humanize(narrative.review_status || narrative.status).toLowerCase()}. Internal review notes and evidence remain available only inside the assigned review workspace.</p>{narrative.published_content ? <div className="noticePanel" style={{ marginTop: 20 }}><span>{narrative.published_content}</span></div> : null}<Link className="secondaryButton" href={`/narratives/new?edit=${narrative.id}`} style={{ marginTop: 24 }}>Edit narrative <ArrowRight size={15} /></Link></section>
        </div>
      </> : null}
    </AppShell>
  );
}

export function NarrativeHistoryPage() {
  const params = useParams();
  const narrativeId = Array.isArray(params?.narrativeId) ? params.narrativeId[0] : params?.narrativeId;
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(
    () => api.getNarrativeHistory(token, narrativeId, { page: 1, page_size: 100 }),
    [token, narrativeId],
    !authLoading && Boolean(token && narrativeId),
  );
  const items = data?.items || [];
  return (
    <AppShell role="community">
      <PageHeader eyebrow="Narrative history" title="A clear record of change." description="Every update keeps the version visible so the story does not lose its context." />
      {loading ? <LoadingState label="Loading narrative history" /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {!loading && !error ? <div className="workspacePanel tablePanel">
        <div className="tableWrap"><table className="dataTable"><thead><tr><th>Version</th><th>Change</th><th>Saved</th></tr></thead><tbody>{items.length === 0 ? <tr><td colSpan="3">No revisions found.</td></tr> : items.map((item) => <tr key={item.id}><td><strong>v{item.version}</strong></td><td>{humanize(item.action)}</td><td>{formatDate(item.changed_at)}</td></tr>)}</tbody></table></div>
      </div> : null}
    </AppShell>
  );
}
