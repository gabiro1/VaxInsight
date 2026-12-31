"use client";
import { FaqSection } from "./FaqSection";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, CheckCircle2, FileText, Grid2X2, Plus, ShieldCheck, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "../auth/AuthProvider";
import { api, getApiErrorMessage } from "../../lib/api";
import { formatDate, humanize, statusTone } from "../../lib/format";
import { AppShell } from "../app/AppShell";
import { PageHeader } from "../app/PageHeader";
import { StatusPill } from "../app/StatusPill";
import { EmptyWorkspace } from "../app/WorkspacePanels";
import { Icon } from "../icons/Icon";
import { ErrorState, LoadingState, useRemoteData } from "../app/RemoteState";

function routeParam(params, name) {
  const value = params?.[name];
  return Array.isArray(value) ? value[0] : value;
}

function AdminMetric({ icon, value, label }) {
  return <div className="metricCard"><div className="metricCardTop"><span className="metricCardIcon"><Icon name={icon} size={19} /></span></div><div><div className="metricCardValue">{value}</div><div className="metricCardLabel">{label}</div></div></div>;
}

function AdminLink({ href, title, description, icon }) {
  return <Link className="dataRow" href={href}><span className="cardIcon" style={{ width: 38, height: 38, flexShrink: 0 }}><Icon name={icon} size={18} /></span><div className="dataRowCopy"><div className="dataRowTitle">{title}</div><div className="dataRowMeta">{description}</div></div><ArrowRight className="dataRowAction" size={16} /></Link>;
}

export function AdminDashboardPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.getAdminDashboardSummary(token), [token], !authLoading && Boolean(token));
  return <AppShell role="administrator"><PageHeader eyebrow="Administration" title="Keep the platform accountable." description="Manage accounts, invitations, content, assignments, and audit activity from one protected workspace." actions={<Link className="primaryButton" href="/admin/invite"><Plus size={16} /> Invite staff</Link>} />{loading ? <LoadingState label="Loading administrator summary" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error ? <><div className="metricGrid"><AdminMetric icon="users" value={data?.users?.active ?? "-"} label="Active accounts" /><AdminMetric icon="file" value={data?.platform?.total_narratives ?? "-"} label="Narratives this period" /><AdminMetric icon="clipboard" value={data?.invitations?.pending ?? "-"} label="Pending invitations" /><AdminMetric icon="shield" value={`${data?.platform?.trusted_info_rate ?? 0}%`} label="Trusted information rate" /></div><div className="workspaceGrid"><section className="workspacePanel"><div className="panelHeader"><div><h2>Management areas</h2><p>Choose the part of the platform you need to review.</p></div><Grid2X2 size={20} color="var(--accent)" /></div><div className="dataList"><AdminLink href="/admin/users" title="User directory" description="Search accounts, roles, and lifecycle status." icon="users" /><AdminLink href="/admin/invitations" title="Invitations" description="Review pending staff invitations and expiry." icon="message" /><AdminLink href="/admin/audit" title="Audit log" description="Inspect sanitized account and workflow events." icon="activity" /><AdminLink href="/admin/assignments" title="Assignments" description="Inspect active reviewer access." icon="clipboard" /></div></section><section className="workspacePanel dark"><div className="panelHeader"><div><h2>Content registry</h2><p>Approved information remains source backed.</p></div><ShieldCheck size={20} color="#f4c1a5" /></div><p className="bodyCopy" style={{ color: "var(--workspace-secondary)" }}>Draft and publish vaccine information only after the content and source have been reviewed.</p><Link className="darkButton" href="/admin/content" style={{ marginTop: 23 }}>Open content <ArrowRight size={16} /></Link></section></div></> : null}</AppShell>;
}

export function AdminUsersPage() {
  const { token, loading: authLoading } = useAuth();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (query === search.trim()) return;
    const timer = setTimeout(() => { setPage(1); setQuery(search.trim()); }, 300);
    return () => clearTimeout(timer);
  }, [search, query]);
  const { data, loading, error, reload } = useRemoteData(() => api.listAdminUsers(token, { page, page_size: 25, search: query || undefined }), [token, query, page], !authLoading && Boolean(token));
  const rows = data?.items || [];
  return <AppShell role="administrator"><PageHeader eyebrow="User directory" title="Manage accounts with care." description="Searchable account metadata without passwords or credential fields." /><div className="directoryToolbar"><label className="filterControl"><span className="srOnly">Search by email</span><input className="formInput" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by email" /></label><span className="pill">{data?.total ?? rows.length} total</span></div>{loading ? <LoadingState label="Loading user directory" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error ? <section className="workspacePanel tablePanel"><div className="tableWrap"><table className="dataTable"><thead><tr><th>Email</th><th>Role</th><th>Status</th><th>Verified</th><th>Last active</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan="5">No accounts match this search.</td></tr> : rows.map((row) => <tr key={row.id}><td><Link className="textLink" href={`/admin/users/${row.id}`}>{row.email}</Link></td><td>{humanize(row.role)}</td><td><StatusPill tone={statusTone(row.status)}>{humanize(row.status)}</StatusPill></td><td>{row.email_verified ? "Yes" : "No"}</td><td>{formatDate(row.last_login_at, "Never")}</td></tr>)}</tbody></table></div><nav aria-label="User pages">
    <button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous page</button>
    <span> Page {page} </span>
    <button disabled={page >= (data?.total_pages || 1)} onClick={() => setPage(page + 1)}>Next page</button>
  </nav></section> : null}</AppShell>;
}

export function AdminUserDetailPage() {
  const params = useParams();
  const userId = routeParam(params, "userId");
  const { token, user: currentUser, loading: authLoading } = useAuth();
  const [actionError, setActionError] = useState("");
  const [saved, setSaved] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [removePassword, setRemovePassword] = useState("");
  const [removing, setRemoving] = useState(false);
  const { data: user, loading, error, reload } = useRemoteData(() => api.getAdminUser(token, userId), [token, userId], !authLoading && Boolean(token && userId));
  const { data: permissions } = useRemoteData(() => api.getAdminUserPermissions(token, userId), [token, userId], !authLoading && Boolean(token && userId));

  async function update(path, body) {
    setActionError("");
    setSaved(false);
    try {
      if (path === "role") await api.updateAdminUserRole(token, userId, body);
      else await api.updateAdminUserStatus(token, userId, body);
      setSaved(true);
      reload();
      return true;
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError));
      return false;
    }
  }

  function changeStatus(nextStatus) {
    if (nextStatus === "deleted") {
      setRemovePassword("");
      setConfirmingRemove(true);
      setActionError("");
      return;
    }
    setConfirmingRemove(false);
    update("status", { status: nextStatus });
  }

  async function confirmRemove(event) {
    event.preventDefault();
    if (!removePassword || removing) return;
    setRemoving(true);
    const ok = await update("status", { status: "deleted", current_password: removePassword });
    setRemoving(false);
    if (ok) {
      setRemovePassword("");
      setConfirmingRemove(false);
    }
  }

  return <AppShell role="administrator">{loading ? <LoadingState label="Loading account" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error && user ? <><PageHeader eyebrow="Account detail" title={user.email} description="Sanitized account metadata and effective permissions." actions={<Link className="secondaryButton" href="/admin/users">Back to user directory <ArrowRight size={16} /></Link>} />{actionError ? <div className="formError" role="alert">{actionError}</div> : null}{saved ? <div className="formNotice"><CheckCircle2 size={17} /> Account updated.</div> : null}<div className="detailGrid"><section className="workspacePanel"><div className="panelHeader"><div><h2>Account information</h2><p>Credentials are never shown here.</p></div><Users size={20} color="var(--accent)" /></div><div className="detailFacts"><div className="factRow"><span>Email</span><strong>{user.email}</strong></div><div className="factRow"><span>Role</span><strong>{humanize(user.role)}</strong></div><div className="factRow"><span>Status</span><strong><StatusPill tone={statusTone(user.status)}>{humanize(user.status)}</StatusPill></strong></div><div className="factRow"><span>Created</span><strong>{formatDate(user.created_at)}</strong></div><div className="factRow"><span>Last active</span><strong>{formatDate(user.last_login_at, "Never")}</strong></div></div></section><section className="workspacePanel"><div className="panelHeader"><div><h2>Manage access</h2><p>Every change is recorded by the API.</p></div><ShieldCheck size={20} color="var(--accent)" /></div><label className="formField"><span className="formLabel">Role</span><select className="formSelect" value={user.role || "community_member"} onChange={(event) => update("role", { role: event.target.value })}><option value="community_member">Community member</option><option value="chw">Community health worker</option><option value="reviewer">Health Expert</option><option value="administrator">Administrator</option></select></label><label className="formField" style={{ marginTop: 16 }}><span className="formLabel">Account status</span><select className="formSelect" value={confirmingRemove ? "deleted" : user.status} onChange={(event) => changeStatus(event.target.value)}><option value="active">Active</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option>{user.id !== currentUser?.id && user.status !== "deleted" ? <option value="deleted">Removed</option> : null}</select></label>{confirmingRemove ? <form className="authForm" style={{ marginTop: 16, padding: 14, border: "1px solid var(--error)", borderRadius: 12 }} onSubmit={confirmRemove}><p className="formHint" style={{ margin: 0 }}>Enter your own administrator password to confirm removing {user.email}. This signs them out and blocks access.</p><label className="formField"><span className="formLabel">Your current password</span><input className="formInput" type="password" value={removePassword} onChange={(event) => { setRemovePassword(event.target.value); setActionError(""); }} required autoComplete="current-password" disabled={removing} /></label><div className="buttonRow"><button className="secondaryButton" type="submit" disabled={removing || !removePassword} style={{ color: "var(--error)", borderColor: "var(--error)" }}>{removing ? "Removing..." : "Confirm removal"}</button><button className="quietButton" type="button" disabled={removing} onClick={() => { setConfirmingRemove(false); setRemovePassword(""); }}>Cancel</button></div></form> : null}<div className="dataList" style={{ marginTop: 22 }}><div className="dataRow"><div className="dataRowCopy"><div className="dataRowTitle">Effective permissions</div><div className="dataRowMeta">{permissions?.permissions?.length || 0} permissions for this account</div></div></div></div></section></div></> : null}</AppShell>;
}

export function AdminInvitePage() {
  const { token } = useAuth();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("chw");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  async function submit(event) { event.preventDefault(); setSaving(true); setError(""); setNotice(""); try { const result = await api.createInvitation(token, { email, role }); setNotice(`${result.message || "Invitation sent"}. Expires ${formatDate(result.expires_at)}.`); setEmail(""); } catch (requestError) { setError(getApiErrorMessage(requestError)); } finally { setSaving(false); } }
  return <AppShell role="administrator"><PageHeader eyebrow="Invite staff" title="Give the right person the right access." description="Staff roles are invitation only. The server remains authoritative for role and account status." /><section className="workspacePanel"><form className="authForm" onSubmit={submit}>{error ? <div className="formError" role="alert">{error}</div> : null}{notice ? <div className="formNotice"><CheckCircle2 size={17} /><span>{notice}</span></div> : null}<label className="formField"><span className="formLabel">Email address</span><input className="formInput" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="staff@example.com" /></label><label className="formField"><span className="formLabel">Role</span><select className="formSelect" value={role} onChange={(event) => setRole(event.target.value)}><option value="chw">Community health worker</option><option value="reviewer">Health Expert</option><option value="administrator">Administrator</option></select></label><button className="primaryButton" type="submit" disabled={saving}>{saving ? "Sending..." : "Create invitation"} <ArrowRight size={16} /></button></form></section></AppShell>;
}

export function AdminNarrativeImportPage() {
  const { token } = useAuth();
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  async function submit(event) { event.preventDefault(); if (!file) { setError("Choose a CSV or Excel file first."); return; } setSaving(true); setError(""); setNotice(""); try { const result = await api.importNarratives(token, file); setNotice(`${result.narratives_created} narratives imported from ${result.filename}.`); } catch (requestError) { setError(getApiErrorMessage(requestError)); } finally { setSaving(false); } }
  return <AppShell role="administrator"><PageHeader eyebrow="Narrative import" title="Bring in a structured record." description="Import remains a protected administrator action and validates every row on the server." /><section className="workspacePanel"><form className="authForm" onSubmit={submit}>{error ? <div className="formError" role="alert">{error}</div> : null}{notice ? <div className="formNotice"><CheckCircle2 size={17} /><span>{notice}</span></div> : null}<label className="formField"><span className="formLabel">Document file</span><input className="formInput" type="file" accept=".csv,.xls,.xlsx" onChange={(event) => setFile(event.target.files?.[0] || null)} required /></label><div className="formHint">The file must contain a content or narrative column. Optional columns include language, topic, and source_context.</div><button className="primaryButton" type="submit" disabled={saving}>{saving ? "Importing..." : "Prepare import"} <ArrowRight size={16} /></button></form></section></AppShell>;
}

export function AdminAssignmentsPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.listAssignments(token, { page: 1, page_size: 100 }), [token], !authLoading && Boolean(token));
  const rows = data?.items || [];
  return <AppShell role="administrator"><PageHeader eyebrow="Assignment management" title="Keep reviewer access precise." description="Inspect assignment metadata and current review state." />{loading ? <LoadingState label="Loading assignments" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error ? <section className="workspacePanel tablePanel"><div className="tableWrap"><table className="dataTable"><thead><tr><th>Assignment</th><th>Narrative</th><th>Status</th><th>Updated</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan="4">No active assignments.</td></tr> : rows.map((row) => <tr key={row.id}><td><strong>{String(row.id).slice(0, 8)}</strong></td><td>{String(row.narrative_id).slice(0, 8)}</td><td><StatusPill tone={statusTone(row.review_status)}>{humanize(row.review_status)}</StatusPill></td><td>{formatDate(row.updated_at)}</td></tr>)}</tbody></table></div></section> : null}</AppShell>;
}

export function AdminInvitationsPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.listAdminInvitations(token, { page: 1, page_size: 100 }), [token], !authLoading && Boolean(token));
  const rows = data?.items || [];
  return <AppShell role="administrator"><PageHeader eyebrow="Invitations" title="See who has been invited." description="Pending staff invitations and their expiry stay visible to administrators." actions={<Link className="primaryButton" href="/admin/invite"><Plus size={16} /> Invite staff</Link>} />{loading ? <LoadingState label="Loading invitations" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error ? <section className="workspacePanel tablePanel"><div className="tableWrap"><table className="dataTable"><thead><tr><th>Recipient</th><th>Role</th><th>State</th><th>Expires</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan="4">No invitations found.</td></tr> : rows.map((row) => <tr key={row.id}><td><Link className="textLink" href={`/admin/invitations/${row.id}`}>{row.email}</Link></td><td>{humanize(row.role)}</td><td><StatusPill tone={statusTone(row.status)}>{humanize(row.status)}</StatusPill></td><td>{formatDate(row.expires_at)}</td></tr>)}</tbody></table></div></section> : null}</AppShell>;
}

export function AdminInvitationDetailPage() {
  const params = useParams();
  const invitationId = routeParam(params, "invitationId");
  const { token, loading: authLoading } = useAuth();
  const [actionError, setActionError] = useState("");
  const [revoked, setRevoked] = useState(false);
  const { data, loading, error, reload } = useRemoteData(() => api.getAdminInvitation(token, invitationId), [token, invitationId], !authLoading && Boolean(token && invitationId));
  async function revoke() { setActionError(""); try { await api.revokeAdminInvitation(token, invitationId); setRevoked(true); reload(); } catch (requestError) { setActionError(getApiErrorMessage(requestError)); } }
  return <AppShell role="administrator">{loading ? <LoadingState label="Loading invitation" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error && data ? <><PageHeader eyebrow="Invitation detail" title={data.email} description="Invitation metadata without exposing the one-time token." actions={<Link className="secondaryButton" href="/admin/invitations">Back to invitations <ArrowRight size={16} /></Link>} />{actionError ? <div className="formError" role="alert">{actionError}</div> : null}{revoked ? <div className="formNotice"><CheckCircle2 size={17} /> Invitation revoked.</div> : null}<section className="workspacePanel"><div className="detailFacts"><div className="factRow"><span>Role</span><strong>{humanize(data.role)}</strong></div><div className="factRow"><span>State</span><strong><StatusPill tone={statusTone(data.status)}>{humanize(data.status)}</StatusPill></strong></div><div className="factRow"><span>Created</span><strong>{formatDate(data.created_at)}</strong></div><div className="factRow"><span>Expires</span><strong>{formatDate(data.expires_at)}</strong></div></div>{data.status === "pending" ? <button className="secondaryButton" type="button" style={{ marginTop: 24 }} onClick={revoke}>Revoke invitation</button> : null}</section></> : null}</AppShell>;
}

export function AdminAuditPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.listAdminAuditEvents(token, { page: 1, page_size: 100 }), [token], !authLoading && Boolean(token));
  const rows = data?.items || [];
  return <AppShell role="administrator"><PageHeader eyebrow="Audit log" title="A quiet record of important actions." description="Sanitized events support accountability without exposing secrets or raw review notes." />{loading ? <LoadingState label="Loading audit log" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error ? <section className="workspacePanel tablePanel"><div className="tableWrap"><table className="dataTable"><thead><tr><th>Action</th><th>Outcome</th><th>Actor</th><th>Time</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan="4">No audit events found.</td></tr> : rows.map((row) => <tr key={row.id}><td><strong>{row.action}</strong></td><td><StatusPill tone={statusTone(row.outcome)}>{humanize(row.outcome)}</StatusPill></td><td>{row.actor_user_id ? String(row.actor_user_id).slice(0, 8) : "System"}</td><td>{formatDate(row.created_at)}</td></tr>)}</tbody></table></div></section> : null}</AppShell>;
}

export function AdminRolesPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.listAdminRoles(token), [token], !authLoading && Boolean(token));
  const roles = data?.items || [];
  return <AppShell role="administrator"><PageHeader eyebrow="Roles" title="Role boundaries in one view." description="Roles are mapped centrally and are not edited from the web surface." />{loading ? <LoadingState label="Loading roles" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error ? <div className="contentGrid">{roles.map((role) => <Link className="contentCard" href={`/admin/roles/${role.role}`} key={role.role}><span className="cardIcon"><ShieldCheck size={21} /></span><h3>{humanize(role.role)}</h3><p>{role.permissions.length} permissions assigned.</p><span className="contentCardMeta">Inspect permissions <ArrowRight size={14} /></span></Link>)}</div> : null}</AppShell>;
}

export function AdminRoleDetailPage() {
  const params = useParams();
  const role = routeParam(params, "role");
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.getAdminRole(token, role), [token, role], !authLoading && Boolean(token && role));
  return <AppShell role="administrator">{loading ? <LoadingState label="Loading role permissions" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error && data ? <><PageHeader eyebrow="Role detail" title={humanize(data.role)} description="Effective permissions remain controlled by the backend." actions={<Link className="secondaryButton" href="/admin/roles">Back to roles <ArrowRight size={16} /></Link>} /><section className="workspacePanel"><div className="dataList">{data.permissions.map((permission) => <div className="dataRow" key={permission}><div className="dataRowCopy"><div className="dataRowTitle">{permission}</div><div className="dataRowMeta">Assigned to this role by the centralized permission catalogue.</div></div><StatusPill tone="success">Allowed</StatusPill></div>)}</div></section></> : null}</AppShell>;
}

export function AdminPermissionsPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.listAdminPermissions(token), [token], !authLoading && Boolean(token));
  const items = data?.items || [];
  return <AppShell role="administrator"><PageHeader eyebrow="Permissions" title="A catalogue, not a guess." description="Inspect the names used by authorization without editing the centralized mapping." />{loading ? <LoadingState label="Loading permissions" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error ? <section className="workspacePanel"><div className="dataList">{items.map((item) => <div className="dataRow" key={item.name}><div className="dataRowCopy"><div className="dataRowTitle">{item.name}</div><div className="dataRowMeta">{item.description}</div></div><StatusPill tone={item.implemented ? "success" : "warning"}>{item.implemented ? "Implemented" : "Reserved"}</StatusPill></div>)}</div></section> : null}</AppShell>;
}

export function AdminContentPage() {
  const { token } = useAuth();
  const empty = { title: "", summary: "", body: "", category: "", language: "en", status: "draft", version: "1", authority: "", name: "", url: "", jurisdiction: "" };
  const [form, setForm] = useState(empty);
  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formVisible, setFormVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  function update(field, value) { setForm((current) => ({ ...current, [field]: value })); }
  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError("");
    try { setItems(await api.listAdminVaccineContent(token) || []); }
    catch (requestError) { setError(getApiErrorMessage(requestError)); }
    finally { setLoading(false); }
  }, [token]);
  useEffect(() => { load(); }, [load]);
  function edit(item) {
    setEditingId(item.id);
    setFormVisible(true);
    setForm({ title: item.title || "", summary: item.summary || "", body: item.body || "", category: item.category || "", language: item.language || "en", status: item.status || "draft", version: String(item.version || 1), authority: item.source?.authority || "", name: item.source?.name || "", url: item.source?.url || "", jurisdiction: item.source?.jurisdiction || "" });
    setNotice(""); setError("");
  }
  function showCreateForm() { setEditingId(null); setForm(empty); setFormVisible(true); setNotice(""); setError(""); }
  function reset() { setEditingId(null); setForm(empty); setFormVisible(false); }
  async function importDrafts() {
    setSaving(true); setError(""); setNotice("");
    try { const created = await api.importArticleDrafts(token); setNotice(created?.length ? `Imported ${created.length} article draft${created.length === 1 ? "" : "s"}.` : "Article drafts are already in the registry."); await load(); }
    catch (requestError) { setError(getApiErrorMessage(requestError)); }
    finally { setSaving(false); }
  }
  async function remove(item) {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    setError(""); setNotice("");
    try { await api.deleteVaccineContent(token, item.id); if (editingId === item.id) reset(); setNotice("Content deleted."); await load(); }
    catch (requestError) { setError(getApiErrorMessage(requestError)); }
  }
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const payload = { source: { authority: form.authority, name: form.name, url: form.url, jurisdiction: form.jurisdiction }, language: form.language, category: form.category, title: form.title, summary: form.summary, body: form.body, version: Math.max(1, Number(form.version) || 1), status: form.status };
      const content = editingId ? await api.updateVaccineContent(token, editingId, payload) : await api.createVaccineContent(token, payload);
      setNotice(editingId ? "Content updated." : `Content ${content.status === "published" ? "published" : "saved as a draft"}.`);
      if (!editingId) reset();
      await load();
    } catch (requestError) { setError(getApiErrorMessage(requestError)); }
    finally { setSaving(false); }
  }
  return <AppShell role="administrator"><FaqSection scope="admin"/><PageHeader eyebrow="Vaccine content" title="Manage vaccine content and article drafts." description="Import the on-disk article drafts, then review, edit, publish, or delete managed records. Article drafts stay hidden from the public until medically reviewed and published through the article workflow." actions={<><button className="primaryButton" type="button" onClick={showCreateForm}>Add content</button><button className="secondaryButton" type="button" onClick={importDrafts} disabled={saving}>Import article drafts</button></>} />
    {error ? <div className="formError" role="alert">{error}</div> : null}
    {notice ? <div className="formNotice"><CheckCircle2 size={17} /> {notice}</div> : null}
    <div className="workspaceGrid">
      {formVisible ? (
        <section className="workspacePanel"><div className="panelHeader"><div><h2>{editingId ? "Edit content" : "Add content"}</h2><p>Source attribution is required for every record.</p></div><button className="inlineLink" type="button" onClick={reset}>Cancel</button></div>
          <form className="authForm" onSubmit={submit}>
            <label className="formField"><span className="formLabel">Title</span><input className="formInput" value={form.title} onChange={(event) => update("title", event.target.value)} required /></label>
            <label className="formField"><span className="formLabel">Category</span><input className="formInput" value={form.category} onChange={(event) => update("category", event.target.value)} required placeholder="article/tt-td or a content category" /></label>
            <label className="formField"><span className="formLabel">Summary</span><textarea className="formTextarea" style={{ minHeight: 120 }} value={form.summary} onChange={(event) => update("summary", event.target.value)} required /></label>
            <label className="formField"><span className="formLabel">Body (JSON for article/*, text for normal content)</span><textarea className="formTextarea" style={{ minHeight: 240, fontFamily: "monospace", fontSize: 12 }} value={form.body} onChange={(event) => update("body", event.target.value)} required /></label>
            <div className="formFieldRow"><label className="formField"><span className="formLabel">Language</span><select className="formSelect" value={form.language} onChange={(event) => update("language", event.target.value)}><option value="en">English</option><option value="rw">Kinyarwanda</option><option value="fr">French</option></select></label><label className="formField"><span className="formLabel">Status</span><select className="formSelect" value={form.status} onChange={(event) => update("status", event.target.value)}><option value="draft">Draft</option><option value="published">Published</option></select></label><label className="formField"><span className="formLabel">Version</span><input className="formInput" type="number" min="1" value={form.version} onChange={(event) => update("version", event.target.value)} required /></label></div>
            <div className="sectionRule"><p className="sectionLabel">Source attribution</p></div>
            <div className="formFieldRow"><label className="formField"><span className="formLabel">Authority</span><input className="formInput" value={form.authority} onChange={(event) => update("authority", event.target.value)} required /></label><label className="formField"><span className="formLabel">Source name</span><input className="formInput" value={form.name} onChange={(event) => update("name", event.target.value)} required /></label></div>
            <label className="formField"><span className="formLabel">Source URL</span><input className="formInput" type="url" value={form.url} onChange={(event) => update("url", event.target.value)} required placeholder="https://example.org/source" /></label>
            <label className="formField"><span className="formLabel">Jurisdiction</span><input className="formInput" value={form.jurisdiction} onChange={(event) => update("jurisdiction", event.target.value)} required /></label>
            <button className="primaryButton" type="submit" disabled={saving}>{saving ? "Saving..." : (editingId ? "Update content" : "Save content")} <ArrowRight size={16} /></button>
          </form>
        </section>
      ) : (
        <section className="workspacePanel"><div className="panelHeader"><div><h2>Managed records</h2><p>Drafts and published records. Article drafts need medical review before public publication.</p></div></div>
          {loading ? <LoadingState label="Loading content" /> : null}
          {!loading && !items.length ? <EmptyWorkspace title="No managed content" description="Add a record or import the local article drafts." /> : null}
          <div className="dataList">{items.map((item) => <article key={item.id} className="dataRow"><div className="dataRowMain"><div className="dataRowCopy"><p className="dataRowTitle">{item.title}</p><p className="dataRowDescription">{item.language?.toUpperCase()} ? {item.category} ? v{item.version} ? {item.status}</p></div><div style={{ display: "flex", gap: 10 }}><button className="inlineLink" type="button" onClick={() => edit(item)}>Edit</button><button className="inlineLink" type="button" onClick={() => remove(item)} style={{ color: "var(--danger, #b42318)" }}>Delete</button></div></div></article>)}</div>
        </section>
      )}
    </div>
  </AppShell>;
}

export function AdminAccessDeniedPage() {
  return <AppShell role="community"><PageHeader eyebrow="Access restricted" title="This workspace is not part of your role." description="The backend remains authoritative for permissions. Return to your own workspace or browse public information." actions={<><Link className="primaryButton" href="/home">Return home <ArrowRight size={16} /></Link><Link className="secondaryButton" href="/resources">Browse resources</Link></>} /><EmptyWorkspace title="Nothing to see here" description="You can continue with the workspace and resources available to your account." /></AppShell>;
}
