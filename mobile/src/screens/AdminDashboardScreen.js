import { RevealScreen } from "../components/FeedbackMotion";
import { SecondaryButton } from "../components/PrimaryButton";
import { SettingsGroup, SettingsRow } from "../components/SettingsGroup";
import { useFocusEffect } from "@react-navigation/native";
import { adminCopy } from "../utils/adminCopy";
import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import {
  AdminAccessDenied,
  AdminCard,
  AdminHeader,
} from "../components/AdminComponents";
import { FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { AppText } from "../components/AppText";
import { mayReport, reportCopy } from "../utils/articleReports";
import { faqCopy } from "../utils/faq";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getErrorMessage } from "../utils/errors";
import { layout, spacing, typography } from "../theme/tokens";

export function AdminDashboardScreen({ navigation }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const isAdmin = user?.role === "administrator";
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (isRefresh = false) => {
      if (!isAdmin) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const result = await authenticatedRequest((token) =>
          api.getAdminDashboardSummary(token),
        );
        setSummary(result);
      } catch (requestError) {
        setError(getErrorMessage(requestError, t));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authenticatedRequest, isAdmin, t],
  );

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const [expanded, setExpanded] = useState("");
  const c = adminCopy(language);
  function group(id, label, icon, children) {
    const open = expanded === id;
    return (
      <SettingsGroup>
        <SettingsRow label={label} icon={icon} expanded={open}
          trailing={open ? "chevron-up" : "chevron-down"}
          onPress={() => setExpanded(open ? "" : id)} />
        {open && children}
      </SettingsGroup>
    );
  }

  if (!isAdmin) return <AdminAccessDenied navigation={navigation} />;
  if (loading && !summary) return <FullScreenLoader label={t.loading} />;
  const users = summary?.users || {};
  const invitations = summary?.invitations || {};
  const sessions = summary?.sessions || {};
  const roles = users.by_role || {};

  return (
    <RevealScreen style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl onRefresh={() => load(true)} refreshing={refreshing} tintColor={colors.orange} />}
        showsVerticalScrollIndicator={false}
      >
        <AdminHeader navigation={navigation} showBack={false} title={t.adminDashboard} />
        {error ? <><InlineNotice message={error} /><SecondaryButton label={t.retry} loading={refreshing} onPress={() => load(true)} /></> : null}
        {summary && <AdminCard>
          <View style={styles.metricGrid}>
            {[[t.totalUsers, users.total], [t.activeUsers, users.active], [t.activeSessions, sessions.active]].map(([label, value]) => (
              <View key={label} style={styles.metric}>
                <AppText style={styles.number}>{value ?? "—"}</AppText>
                <AppText style={styles.caption}>{label}</AppText>
              </View>
            ))}
          </View>
        </AdminCard>}
        <SettingsGroup label={c.people}>
          <SettingsRow icon="people-outline" label={t.adminViewUsers} onPress={() => navigation.navigate("AdminUsers")} />
          <SettingsRow icon="person-add-outline" label={c.add} onPress={() => navigation.navigate("AdminAddUser")} />
          <SettingsRow icon="mail-outline" label={t.adminInvitations}
            value={invitations.pending ? String(invitations.pending) : undefined}
            onPress={() => navigation.navigate("AdminInvitations")} />
        </SettingsGroup>
        {group("content", c.content, "library-outline", <>
          <SettingsRow label={t.adminManageContent} icon="document-text-outline" onPress={() => navigation.navigate("AdminContent")} />
          <SettingsRow label={faqCopy(language).manage} icon="help-circle-outline" onPress={() => navigation.navigate("ManageFaqs")} />
          {mayReport(user,true) && <SettingsRow label={reportCopy(language).queue} icon="flag-outline" onPress={() => navigation.navigate("ArticleReports")} />}
          <SettingsRow label={t.importNarratives} icon="cloud-upload-outline" onPress={() => navigation.navigate("AdminNarrativeImport")} />
        </>)}
        {group("access", c.access, "shield-checkmark-outline", <>
          <SettingsRow label={t.adminRoles} icon="key-outline" onPress={() => navigation.navigate("AdminRoles")} />
          <SettingsRow label={t.adminPermissions} icon="list-outline" onPress={() => navigation.navigate("AdminPermissions")} />
          <SettingsRow label={t.adminAudit} icon="time-outline" onPress={() => navigation.navigate("AdminAudit")} />
        </>)}
        {summary && group("roles", t.roleBreakdown, "pie-chart-outline",
          <View style={styles.roleList}>
            {[[t.communityMember, roles.community_member], [t.chw, roles.chw], [t.reviewer, roles.reviewer],
              [t.administrator, roles.administrator], [t.unassigned, roles.unassigned]].map(([label, value]) => (
              <View key={label} style={styles.roleRow}>
                <AppText style={{ flex: 1 }}>{label}</AppText><AppText variant="label">{value ?? "—"}</AppText>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </RevealScreen>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88, gap: spacing.md },
  metricGrid: { gap: spacing.sm },
  metric: { flexDirection: "row-reverse", alignItems: "center", gap: spacing.md },
  number: { color: colors.ink, fontFamily: typography.family.heading, fontSize: 25, lineHeight: 31 },
  caption: { flex: 1, color: colors.secondaryText, fontSize: 15, lineHeight: 21 },
  roleList: { padding: spacing.md, gap: spacing.sm },
  roleRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
});
