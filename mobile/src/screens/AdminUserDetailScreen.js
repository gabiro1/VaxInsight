import { RevealScreen } from "../components/FeedbackMotion";
import { useCallback, useEffect, useState } from "react";
import { Disclosure } from "../components/ReviewOutcome";
import { adminCopy } from "../utils/adminCopy";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import {
  AdminAccessDenied,
  AdminCard,
  AdminHeader,
  ChoiceChip,
} from "../components/AdminComponents";
import { AppText } from "../components/AppText";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { InvalidRouteState } from "../components/InvalidRouteState";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import {
  accountStatusLabel,
  formatDate,
  getErrorMessage,
  roleLabel,
} from "../utils/errors";
import { layout, spacing, typography } from "../theme/tokens";

const roles = ["community_member", "chw", "reviewer", "administrator"];
const statuses = ["active", "suspended", "deactivated"];

export function AdminUserDetailScreen({ navigation, route }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === "administrator";
  const userId = route?.params?.userId;
  const [account, setAccount] = useState(null);
  const [permissionData, setPermissionData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const c = adminCopy(language);
  const [notice, setNotice] = useState(route?.params?.created ? c.created : "");
  const [section, setSection] = useState("");
  const disclosure = (id, label) => (
    <Disclosure label={label} open={section === id} onPress={() => setSection(section === id ? "" : id)} />
  );
  const [busy, setBusy] = useState("");
  const [selectedRole, setSelectedRole] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [pendingChange, setPendingChange] = useState(null);
  const [removePassword, setRemovePassword] = useState("");
  const [removeError, setRemoveError] = useState("");

  const removing = pendingChange?.type === "remove";
  const load = useCallback(async () => {
    if (!isAdmin || !userId) return;
    setLoading(true);
    setError("");
    try {
      const [accountResult, permissionsResult] = await authenticatedRequest((token) =>
        Promise.all([
          api.getAdminUser(token, userId),
          api.getAdminUserPermissions(token, userId),
        ]),
      );
      setAccount(accountResult);
      setPermissionData(permissionsResult);
      setSelectedRole(accountResult.role || "");
      setSelectedStatus(accountResult.status || "");
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, isAdmin, t, userId]);

  useEffect(() => {
    load();
  }, [load]);

  const updateRole = async () => {
    setBusy("role");
    setError("");
    try {
      await authenticatedRequest((token) =>
        api.updateAdminUserRole(token, userId, { role: selectedRole }),
      );
      setNotice(t.roleUpdated);
      await load();
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setBusy("");
      setPendingChange(null);
    }
  };

  const updateStatus = async () => {
    if (busy) return;
    const nextStatus = removing ? "deleted" : selectedStatus;
    const requiresPassword = nextStatus === "deleted";
    if (requiresPassword && !removePassword) {
      setRemoveError(t.checkPassword);
      return;
    }
    setBusy("status");
    setError("");
    setRemoveError("");
    try {
      const body = { status: nextStatus };
      if (requiresPassword) body.current_password = removePassword;
      await authenticatedRequest((token) =>
        api.updateAdminUserStatus(token, userId, body),
      );
      setRemovePassword("");
      setRemoveError("");
      setPendingChange(null);
      if (removing) {
        navigation.goBack();
        return;
      }
      setNotice(t.accountUpdated);
      await load();
    } catch (requestError) {
      const message = getErrorMessage(requestError, t);
      if (requiresPassword) setRemoveError(message);
      else setError(message);
    } finally {
      setBusy("");
      if (!requiresPassword) setPendingChange(null);
    }
  };

  if (!isAdmin) return <AdminAccessDenied navigation={navigation} />;
  if (!userId) return <InvalidRouteState navigation={navigation} title={t.adminUserDetails} />;
  if (loading && !account) return <FullScreenLoader variant="detail" label={t.loading} />;
  if (error && !account) {
    return (
      <RevealScreen style={styles.safeArea}>
        <View style={styles.content}>
          <AdminHeader navigation={navigation} title={t.adminUserDetails} />
          <ErrorState actionLabel={t.retry} description={error} onRetry={load} title={t.genericError} />
        </View>
      </RevealScreen>
    );
  }

  const isSelf = account?.id === currentUser?.id;
  const roleChanged = selectedRole !== account?.role;
  const statusChanged = selectedStatus !== account?.status;
  const permissions = permissionData?.permissions || [];

  return (
    <RevealScreen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <AdminHeader navigation={navigation} title={t.adminUserDetails} />
        {error ? <InlineNotice message={error} /> : null}
        {notice ? <InlineNotice message={notice} tone="success" /> : null}

        <AdminCard>
          <View style={styles.identityRow}>
            <View style={styles.avatar}><AppText style={styles.avatarText}>{account?.email?.slice(0, 1).toUpperCase()}</AppText></View>
            <View style={styles.identityCopy}>
              <AppText variant="card" numberOfLines={1}>{account?.email}</AppText>
              <AppText style={styles.meta}>{roleLabel(account?.role, t)}</AppText>
            </View>
            <StatusPill label={accountStatusLabel(account?.status, t)} tone={account?.status === "active" ? "success" : account?.status === "pending" ? "warning" : "neutral"} />
          </View>
          <View style={styles.detailGrid}>
            <Detail label={t.emailVerified} value={account?.email_verified ? t.verified : t.emailNotVerified} />
            <Detail label={t.createdAt} value={formatDate(account?.created_at, language)} />
            <Detail label={t.lastLogin} value={account?.last_login_at ? formatDate(account.last_login_at, language) : t.emptyDescription} />
            <Detail label={t.updatedAt} value={formatDate(account?.updated_at, language)} />
          </View>
        </AdminCard>

        {!isSelf && account?.status !== "deleted" && <AdminCard>
          {disclosure("role", t.changeRole)}
          {section === "role" && <>
          <AppText style={styles.helper}>{t.chooseRole}</AppText>
          <View style={styles.chipWrap}>
            {roles.map((role) => (
              <ChoiceChip
                key={role}
                label={roleLabel(role, t)}
                onPress={() => setSelectedRole(role)}
                selected={selectedRole === role}
              />
            ))}
          </View>
          <SecondaryButton disabled={!roleChanged || Boolean(busy)} label={t.saveRole} loading={busy === "role"} onPress={() => setPendingChange({ type: "role" })} />
          </>}
        </AdminCard>}

        {!isSelf && <AdminCard>
          {disclosure("status", t.changeStatus)}
          {section === "status" && <>
          <AppText style={styles.helper}>{t.chooseStatus}</AppText>
          <View style={styles.chipWrap}>
            {statuses.map((status) => (
              <ChoiceChip
                key={status}
                label={accountStatusLabel(status, t)}
                onPress={() => setSelectedStatus(status)}
                selected={selectedStatus === status}
              />
            ))}
          </View>
          <PrimaryButton disabled={!statusChanged || Boolean(busy)} label={t.saveStatus} loading={busy === "status"} onPress={() => setPendingChange({ type: "status" })} />
          </>}
        </AdminCard>}

        <AdminCard>
          {disclosure("permissions", t.effectivePermissions)}
          {section === "permissions" && <>
          {!permissions.length ? <AppText style={styles.helper}>{t.noPermissions}</AppText> : null}
          <View style={styles.permissionList}>
            {permissions.map((permission) => (
              <View key={permission} style={styles.permissionRow}>
                <AppText style={styles.permissionText}>{permission}</AppText>
                <StatusPill label={t.implemented} tone="success" />
              </View>
            ))}
          </View>
          </>}
        </AdminCard>
        {!isSelf && account?.status !== "deleted" && (
          <Pressable accessibilityRole="button" disabled={Boolean(busy)} style={{ padding: spacing.md, alignItems: "center" }} onPress={() => { setRemovePassword(""); setRemoveError(""); setError(""); setPendingChange({ type: "remove" }); }}>
            <AppText style={{ color: colors.error }}>{c.remove}</AppText>
          </Pressable>
        )}
      </ScrollView>
      <ConfirmDialog
        cancelLabel={t.cancel}
        destructive={removing}
        loading={Boolean(busy)}
        confirmLabel={removing ? c.remove : pendingChange?.type === "role" ? t.saveRole : t.saveStatus}
        description={removing ? account?.email + "\n" + c.removeHint + "\n\n" + c.passwordPrompt : pendingChange?.type === "role" ? t.confirmRoleChangeDescription : t.confirmStatusChangeDescription}
        onCancel={() => { if (!busy) { setPendingChange(null); setRemovePassword(""); setRemoveError(""); } }}
        onConfirm={busy ? () => {} : pendingChange?.type === "role" ? updateRole : updateStatus}
        onPasswordChange={removing ? (value) => { setRemovePassword(value); setRemoveError(""); } : undefined}
        passwordError={removing ? removeError : undefined}
        passwordLabel={removing ? t.currentPassword : undefined}
        passwordValue={removePassword}
        title={removing ? c.remove : pendingChange?.type === "role" ? t.confirmRoleChangeTitle : t.confirmStatusChangeTitle}
        visible={Boolean(pendingChange)}
      />
    </RevealScreen>
  );
}

function Detail({ label, value }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View style={styles.detail}>
      <AppText style={styles.detailLabel}>{label}</AppText>
      <AppText style={styles.detailValue}>{value}</AppText>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, padding: layout.gutter },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.xxl, gap: spacing.lg },
  identityRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary },
  avatarText: { color: colors.primaryText, fontFamily: typography.family.display, fontSize: 22 },
  identityCopy: { flex: 1, gap: spacing.xxs },
  meta: { color: colors.muted, fontSize: 12 },
  detailGrid: { marginTop: spacing.lg, gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.md },
  detail: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  detailLabel: { color: colors.muted, fontSize: 13 },
  detailValue: { flex: 1, color: colors.primaryText, fontSize: 13, textAlign: "right" },
  helper: { color: colors.secondaryText, lineHeight: 20 },
  warning: { color: colors.warning, fontSize: 12, lineHeight: 18 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  permissionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  permissionList: { marginTop: spacing.md, gap: spacing.xs },
  permissionRow: { minHeight: 42, paddingVertical: spacing.xs, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  permissionText: { color: colors.secondaryText, fontSize: 13, flex: 1 },
});
