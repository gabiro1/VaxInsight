import { RevealScreen } from "../components/FeedbackMotion";
import { SettingsGroup, SettingsRow } from "../components/SettingsGroup";
import { NarrativeCard } from "../components/NarrativeCard";
import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import { formatDate, getErrorMessage, reviewStatusLabel } from "../utils/errors";
import { privateCopy, staffRole } from "../utils/privateFactCheck";
import { useAuth } from "../context/AuthContext";
import { faqCopy } from "../utils/faq";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { EmptyState, ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { LanguageSelector } from "../components/LanguageSelector";
import { SecondaryButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function ReviewQueueScreen({ navigation }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState("");

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const result = await authenticatedRequest((token) =>
          api.listAssignments(token, { page: 1, page_size: 20, include_reviewed: true }),
        );
        setItems(result?.items || []);
        setPage(result?.page || 1);
        setTotalPages(result?.total_pages || 1);
      } catch (requestError) {
        setError(getErrorMessage(requestError, t));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authenticatedRequest, t],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const loadMore = async () => {
    if (loadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    setError("");
    try {
      const result = await authenticatedRequest((token) =>
        api.listAssignments(token, { page: nextPage, page_size: 20, include_reviewed: true }),
      );
      setItems((current) => [...current, ...(result?.items || [])]);
      setPage(result?.page || nextPage);
      setTotalPages(result?.total_pages || totalPages);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading && !items.length) return <FullScreenLoader label={t.loading} />;

  if (user?.role !== "reviewer") {
    return (
      <RevealScreen style={styles.safeArea}>
        <ErrorState description={t.notAuthorized} onRetry={() => navigation.goBack()} title={t.notAuthorized} />
      </RevealScreen>
    );
  }

  return (
    <RevealScreen style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl onRefresh={() => load(true)} refreshing={refreshing} tintColor={colors.orange} />}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader navigation={navigation} showBack={navigation.canGoBack()} right={<LanguageSelector />} title={t.reviewQueue} />
        <View style={styles.intro}>
          <AppText style={styles.description}>{t.reviewQueueIntro}</AppText>
          {(user?.role === "reviewer" || staffRole(user)) && (
            <SettingsGroup>
              {user?.role === "reviewer" && <SettingsRow icon="help-circle-outline" label={faqCopy(language).review} onPress={() => navigation.navigate("ReviewFaqs")} />}
              {staffRole(user) && <SettingsRow icon="chatbubbles-outline" label={privateCopy(language).title} onPress={() => navigation.navigate("PrivateFactChecks")} />}
            </SettingsGroup>
          )}
          {totalPages > 1 ? <AppText style={styles.pageLabel}>{t.pageOf.replace("{page}", page).replace("{total}", totalPages)}</AppText> : null}
        </View>
        {error && items.length ? <><InlineNotice message={error} /><SecondaryButton label={t.retry} loading={refreshing} onPress={() => load(true)} /></> : null}
        {error && !items.length ? <ErrorState actionLabel={t.retry} description={error} onRetry={() => load()} title={t.genericError} /> : null}
        {!error && !items.length ? <EmptyState description={t.noAssignmentsDescription} icon="checkmark-done-outline" title={t.noAssignmentsTitle} /> : null}
        <View style={styles.list}>
          {items.map((assignment) => (
            <NarrativeCard
              key={assignment.id}
              content={assignment.narrative?.content || t.reviewDetails}
              status={reviewStatusLabel(assignment.review_status, t)}
              tone={assignment.review_status === "requires_escalation" ? "warning" : assignment.review_status === "reviewed" ? "success" : "neutral"}
              onPress={() => navigation.navigate("ReviewDetail", { assignmentId: assignment.id })}
            >
              <View style={styles.metaRow}>
                <AppText style={styles.meta}>{t.assignedAt}: {formatDate(assignment.assigned_at, language)}</AppText>
                <AppText style={styles.meta}>{t.updatedAt}: {formatDate(assignment.updated_at, language)}</AppText>
              </View>
            </NarrativeCard>
          ))}
        </View>
        {!error && page < totalPages ? <SecondaryButton label={t.loadMore} loading={loadingMore} onPress={loadMore} /> : null}
      </ScrollView>
    </RevealScreen>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88, gap: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  intro: { gap: spacing.md },
  description: { fontSize: 14, lineHeight: 20, color: colors.secondaryText },
  list: { gap: spacing.md },
  pageLabel: { color: colors.muted, fontSize: 13 },
  metaRow: { flexWrap: "wrap", flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  meta: { color: colors.muted, fontSize: 12 },
});
