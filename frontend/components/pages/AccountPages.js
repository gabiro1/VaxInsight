"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, CheckCircle2, Moon, Save, Sun, Trash2, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "../auth/AuthProvider";
import { api, getApiErrorMessage } from "../../lib/api";
import { formatDate, humanize } from "../../lib/format";
import { AppShell } from "../app/AppShell";
import { PageHeader } from "../app/PageHeader";
import { ErrorState, LoadingState, useRemoteData } from "../app/RemoteState";

export function SettingsPage() {
  const { user, token, logout, loading: authLoading } = useAuth();
  const router = useRouter();
  const { data: preferences, loading, error, reload } = useRemoteData(() => api.getNotificationPreferences(token), [token], !authLoading && Boolean(token));
  const [theme, setTheme] = useState("light");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    const stored = typeof window !== "undefined" ? window.localStorage.getItem("vaxinfo.theme") : null;
    if (stored) setTheme(stored);
  }, []);

  function changeTheme(nextTheme) {
    setTheme(nextTheme);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("vaxinfo.theme", nextTheme);
      document.documentElement.dataset.theme = nextTheme;
    }
  }

  async function deleteAccount(event) {
    event?.preventDefault();
    if (!deletePassword || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api.deleteAccount(token, deletePassword);
      setDeletePassword("");
      await logout();
      router.replace("/");
    } catch (requestError) {
      setDeleteError(getApiErrorMessage(requestError));
      setDeleting(false);
    }
  }

  return <AppShell role="community"><PageHeader eyebrow="Account settings" title="Make VaxInfo yours." description={`Manage ${user?.email || "your account"}, how the workspace looks, and how notification preferences are stored.`} /><div className="workspaceGrid"><section className="workspacePanel"><div className="panelHeader"><div><h2>Account</h2><p>Personal information and access.</p></div><UserRound size={20} color="var(--accent)" /></div><div className="dataList"><Link className="dataRow" href="/account/edit"><div className="dataRowCopy"><div className="dataRowTitle">Edit personal details</div><div className="dataRowMeta">Update your name or email address</div></div><ArrowRight size={16} color="var(--muted-text)" /></Link><Link className="dataRow" href="/notifications/settings"><div className="dataRowCopy"><div className="dataRowTitle">Notifications</div><div className="dataRowMeta">Choose the cadence saved for your account</div></div><ArrowRight size={16} color="var(--muted-text)" /></Link></div></section><section className="workspacePanel"><div className="panelHeader"><div><h2>Preferences</h2><p>Reading preferences are stored in this browser.</p></div><Sun size={20} color="var(--accent)" /></div><div className="dataRow"><div className="dataRowCopy"><div className="dataRowTitle">Appearance</div><div className="dataRowMeta">{theme === "dark" ? "Dark mode" : "Light mode"}</div></div><div className="buttonRow"><button className={`iconButton${theme === "light" ? " selected" : ""}`} aria-label="Light mode" type="button" onClick={() => changeTheme("light")}><Sun size={16} /></button><button className={`iconButton${theme === "dark" ? " selected" : ""}`} aria-label="Dark mode" type="button" onClick={() => changeTheme("dark")}><Moon size={16} /></button></div></div>{loading ? <LoadingState label="Loading notification preference" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{preferences ? <div className="dataRow" style={{ marginTop: 10 }}><div className="dataRowCopy"><div className="dataRowTitle">Notification cadence</div><div className="dataRowMeta">Saved on the server</div></div><strong>{humanize(preferences.frequency)}</strong></div> : null}</section></div><section className="workspacePanel" style={{ marginTop: 18 }}>
    <h2>Privacy and terms</h2>
    <nav className="buttonRow" aria-label="Privacy settings">
      <Link className="secondaryButton" href="/legal/privacy">Privacy policy</Link>
      <Link className="secondaryButton" href="/legal/cookies">Cookie preferences</Link>
      <Link className="secondaryButton" href="/legal/terms">Terms</Link>
      <Link className="secondaryButton" href="/legal/business">Business details</Link>
    </nav>
  </section><PasswordChangePanel token={token} /><section className="workspacePanel" style={{ marginTop: 18 }}><div className="panelHeader"><div><h2>Danger zone</h2><p>Account deletion is permanent and cannot be undone.</p></div><Trash2 size={20} color="var(--error)" /></div>{deleteError ? <div className="formError" role="alert">{deleteError}</div> : null}{!confirmingDelete ? <button className="secondaryButton" type="button" style={{ color: "var(--error)", borderColor: "var(--error)" }} onClick={() => { setConfirmingDelete(true); setDeletePassword(""); setDeleteError(""); }}>Delete account</button> : <form className="authForm" onSubmit={deleteAccount}><label className="formField"><span className="formLabel">Enter your current password to confirm</span><input className="formInput" type="password" value={deletePassword} onChange={(event) => { setDeletePassword(event.target.value); setDeleteError(""); }} required autoComplete="current-password" disabled={deleting} /></label><div className="buttonRow"><button className="secondaryButton" type="submit" disabled={deleting || !deletePassword} style={{ color: "var(--error)", borderColor: "var(--error)" }}>{deleting ? "Deleting..." : "Confirm permanent deletion"}</button><button className="quietButton" type="button" disabled={deleting} onClick={() => { setConfirmingDelete(false); setDeletePassword(""); setDeleteError(""); }}>Cancel</button></div></form>}</section></AppShell>;
}

function PasswordChangePanel({ token }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      await api.changePassword(token, { current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setSaved(true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }
  return <section className="workspacePanel" style={{ marginTop: 18 }}><div className="panelHeader"><div><h2>Change password</h2><p>Use a strong password with at least eight characters, including upper, lower, number, and special characters.</p></div></div><form className="authForm" onSubmit={submit}>{error ? <div className="formError" role="alert">{error}</div> : null}{saved ? <div className="formNotice"><CheckCircle2 size={17} /> Password changed.</div> : null}<label className="formField"><span className="formLabel">Current password</span><input className="formInput" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required autoComplete="current-password" /></label><label className="formField"><span className="formLabel">New password</span><input className="formInput" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} required autoComplete="new-password" /></label><button className="secondaryButton" type="submit" disabled={saving}>{saving ? "Saving..." : "Change password"} <Save size={16} /></button></form></section>;
}

export function EditProfilePage() {
  const { user, token, updateUser } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setFullName(user?.full_name || "");
    setEmail(user?.email || "");
  }, [user]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const updated = await api.updateProfile(token, { full_name: fullName, email });
      updateUser(updated);
      setSaved(true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return <AppShell role="community"><PageHeader eyebrow="Personal details" title="Keep your profile current." description="Update your name or start an email verification flow." /><section className="workspacePanel"><form className="authForm" onSubmit={submit}>{error ? <div className="formError" role="alert">{error}</div> : null}<label className="formField"><span className="formLabel">Full name</span><input className="formInput" value={fullName} onChange={(event) => setFullName(event.target.value)} required /></label><label className="formField"><span className="formLabel">Email address</span><input className="formInput" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /><span className="formHint">Changing email may require verification before it becomes active.</span></label>{saved ? <div className="formNotice"><CheckCircle2 size={17} /><span>Profile updated. Check your inbox if email verification is needed.</span></div> : null}<div className="buttonRow"><button className="primaryButton" type="submit" disabled={saving}><Save size={16} /> {saving ? "Saving..." : "Save changes"}</button><Link className="quietButton" href="/settings">Cancel</Link></div></form></section></AppShell>;
}

export function NotificationsPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.getNotificationPreferences(token), [token], !authLoading && Boolean(token));
  return <AppShell role="community"><PageHeader eyebrow="Notifications" title="Keep useful updates close." description="This account view reflects the notification preference stored by VaxInfo." actions={<Link className="secondaryButton" href="/notifications/settings">Notification settings <ArrowRight size={16} /></Link>} />{loading ? <LoadingState label="Loading notification status" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error && data ? <div className="workspacePanel"><div className="panelHeader"><div><h2>Server preference</h2><p>Push delivery is managed by the registered mobile device.</p></div><Bell size={28} color="var(--accent)" /></div><div className="detailFacts"><div className="factRow"><span>Frequency</span><strong>{humanize(data.frequency)}</strong></div><div className="factRow"><span>Last notification</span><strong>{formatDate(data.last_notified_at, "None recorded")}</strong></div><div className="factRow"><span>Last analysis reminder</span><strong>{formatDate(data.last_analysis_reminder_at, "None recorded")}</strong></div><div className="factRow"><span>Preference updated</span><strong>{formatDate(data.updated_at)}</strong></div></div><div className="noticePanel" style={{ marginTop: 24 }}><Bell size={18} /><span>The API currently exposes preferences and device registration, not an inbox history. No notifications are fabricated here.</span></div></div> : null}</AppShell>;
}

export function NotificationSettingsPage() {
  const { token, loading: authLoading } = useAuth();
  const { data, loading, error, reload } = useRemoteData(() => api.getNotificationPreferences(token), [token], !authLoading && Boolean(token));
  const [frequency, setFrequency] = useState("daily");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  useEffect(() => { if (data?.frequency) setFrequency(data.frequency); }, [data]);
  async function save(next) {
    if (saving || next === frequency) return;
    const previous = frequency;
    setFrequency(next);
    setSaving(true);
    setSaved(false);
    setSaveError("");
    try {
      await api.updateNotificationPreferences(token, { frequency: next });
      setSaved(true);
    } catch (requestError) {
      setFrequency(previous);
      setSaveError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }
  return <AppShell role="community"><PageHeader eyebrow="Notification settings" title="Choose your rhythm." description="Control the cadence saved for your account. Push delivery still requires a registered mobile device." />{loading ? <LoadingState label="Loading notification preference" /> : null}{error ? <ErrorState error={error} onRetry={reload} /> : null}{!loading && !error ? <section className="workspacePanel"><div className="panelHeader"><div><h2>Push notifications</h2><p>Frequency is stored in your VaxInfo account.</p></div><Bell size={20} color="var(--accent)" /></div>{saveError ? <div className="formError" role="alert">{saveError}</div> : null}<label className="formField"><span className="formLabel">Notification frequency</span><select className="formSelect" value={frequency} disabled={saving} onChange={(event) => save(event.target.value)}><option value="hourly">Hourly</option><option value="daily">Daily</option><option value="two_days">Every two days</option><option value="monthly">Monthly</option></select></label>{saved ? <div className="formNotice" style={{ marginTop: 17 }}><CheckCircle2 size={17} /><span>Notification frequency updated.</span></div> : null}{saving ? <span role="status">Saving...</span> : null}</section> : null}</AppShell>;
}
