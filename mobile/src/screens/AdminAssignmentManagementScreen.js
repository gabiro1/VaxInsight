import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import {
  AdminAccessDenied,
  AdminCard,
  AdminHeader,
  AdminPagination,
  ChoiceChip,
} from "../components/AdminComponents";
import { AppText } from "../components/AppText";
import { InitialAssignment } from "../components/InitialAssignment";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ErrorState, EmptyState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { InputField } from "../components/InputField";
import { DangerButton, SecondaryButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { assignmentStatusLabel, getErrorMessage, reviewStatusLabel } from "../utils/errors";
import { layout, radii, spacing } from "../theme/tokens";

const PAGE_SIZE = 20;

function shortId(value) {
  return value ? `${String(value).slice(0, 8)}...` : "-";
}

export function AdminAssignmentManagementScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const isAdmin = user?.role === "administrator";
  const [items, setItems] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [selectedReviewer, setSelectedReviewer] = useState("");
  const [reason, setReason] = useState("");
  const [confirmingAction, setConfirmingAction] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reviewerById = useMemo(
    () => new Map(reviewers.map((reviewer) => [reviewer.id, reviewer])),
    [reviewers],
  );

  const load = useCallback(async (isRefresh = false) => {
    if (!isAdmin) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const result = await authenticatedRequest((token) =>
        Promise.all([
          api.listAssignments(token, { page, page_size: PAGE_SIZE }),
          api.listAdminUsers(token, {
            page: 1,
            page_size: 100,
            role: "reviewer",
            status: "active",
          }),
        ]),
      );
      const [assignmentPage, reviewerPage] = result;
      setItems(assignmentPage?.items || []);
      setTotalPages(assignmentPage?.total_pages || 1);
      setReviewers(reviewerPage?.items || []);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authenticatedRequest, isAdmin, page, t]);

  useEffect(() => {
    load();
  }, [load]);

  const selectAssignment = (assignment) => {
    setSelected(assignment);
    setSelectedReviewer(assignment.reviewer_id || "");
    setReason("");
    setError("");
    setNotice("");
  };

  const requestAction = (action) => {
    if (!selected || !reason.trim()) {
      setError(t.reasonRequired);
      return;
    }
    if (action === "reassign" && !selectedReviewer) {
      setError(t.chooseReviewer);
      return;
    }
    setError("");
    setConfirmingAction(action);
  };

  const performAction = async () => {
    if (!selected) return;
    const action = confirmingAction;
    setBusy(true);
    setConfirmingAction("");
    setError("");
    try {
      if (action === "reassign") {
        await authenticatedRequest((token) =>
          api.reassignAssignment(token, selected.narrative_id, {
            reviewer_id: selectedReviewer,
            reason: reason.trim(),
          }),
        );
        setNotice(t.assignmentReassigned);
      } else {
        await authenticatedRequest((token) =>
          api.revokeAssignment(token, selected.narrative_id, { reason: reason.trim() }),
        );
        setNotice(t.assignmentRevoked);
      }
      setSelected(null);
      setReason("");
      await load(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin) return <AdminAccessDenied navigation={navigation} />;
  if (loading && !items.length) return <FullScreenLoader label={t.loading} />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl onRefresh={() => load(true)} refreshing={refreshing} tintColor={colors.orange} />}
        showsVerticalScrollIndicator={false}
      >
        <AdminHeader description={t.adminAssignmentsIntro} navigation={navigation} title={t.adminAssignments} />
        {error ? <InlineNotice message={error} /> : null}
        {notice ? <InlineNotice message={notice} tone="success" /> : null}
        <InitialAssignment key={user.id} request={authenticatedRequest} onCreated={() => load(true)} />
        {error && !items.length ? <ErrorState actionLabel={t.retry} description={error} onRetry={() => load()} title={t.genericError} /> : null}
        {!error && !items.length ? <EmptyState description={t.noAssignmentsDescription} icon="git-branch-outline" title={t.noAssignmentsTitle} /> : null}
        <View style={styles.list}>
          {items.map((assignment) => {
            const reviewer = reviewerById.get(assignment.reviewer_id);
            const active = selected?.id === assignment.id;
            return (
              <View key={assignment.id}>
                <SecondaryButton
                  label={`${shortId(assignment.narrative_id)} · ${reviewer?.email || shortId(assignment.reviewer_id)}`}
                  onPress={() => selectAssignment(assignment)}
                />
                <View style={styles.assignmentMeta}>
                  <StatusPill label={assignmentStatusLabel(assignment.status, t)} tone={assignment.status === "active" ? "success" : "neutral"} />
                  <AppText style={styles.meta}>{reviewStatusLabel(assignment.review_status, t)}</AppText>
                </View>
              </View>
            );
          })}
        </View>
        {selected ? (
          <AdminCard>
            <AppText variant="section">{t.adminAssignments}</AppText>
            <AppText style={styles.helper}>{t.chooseReviewer}</AppText>
            <View style={styles.chipWrap}>
              {reviewers.map((reviewer) => (
                <ChoiceChip
                  key={reviewer.id}
                  label={reviewer.email}
                  onPress={() => setSelectedReviewer(reviewer.id)}
                  selected={selectedReviewer === reviewer.id}
                />
              ))}
            </View>
            <InputField label={t.assignmentReason} onChangeText={setReason} value={reason} />
            <SecondaryButton label={t.reassignAssignment} loading={busy} onPress={() => requestAction("reassign")} />
            <DangerButton label={t.revokeAssignment} loading={busy} onPress={() => requestAction("revoke")} />
          </AdminCard>
        ) : null}
        <AdminPagination
          onNext={() => setPage((current) => Math.min(current + 1, totalPages))}
          onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
          page={page}
          totalPages={totalPages}
        />
      </ScrollView>
      <ConfirmDialog
        cancelLabel={t.cancel}
        confirmLabel={confirmingAction === "reassign" ? t.reassignAssignment : t.revokeAssignment}
        description={confirmingAction === "reassign" ? t.confirmReassignDescription : t.confirmRevokeAssignmentDescription}
        destructive={confirmingAction === "revoke"}
        onCancel={() => setConfirmingAction("")}
        onConfirm={performAction}
        title={confirmingAction === "reassign" ? t.confirmReassignTitle : t.confirmRevokeAssignmentTitle}
        visible={Boolean(confirmingAction)}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge, gap: spacing.md },
  helper: { color: colors.secondaryText, lineHeight: 21 },
  list: { gap: spacing.md },
  assignmentMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap", paddingTop: spacing.xs },
  meta: { color: colors.muted, fontSize: 12 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
});
