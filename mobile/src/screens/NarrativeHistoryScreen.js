import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { formatDate, getErrorMessage } from "../utils/errors";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { EmptyState, ErrorState, FullScreenLoader } from "../components/StateView";
import { LanguageSelector } from "../components/LanguageSelector";
import { SecondaryButton, TextButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { InvalidRouteState } from "../components/InvalidRouteState";
import { ScreenHeader } from "../components/ScreenPrimitives";

function revisionLabel(action, t) {
  return action === "created" ? t.revisionCreated : t.revisionUpdated;
}

export function NarrativeHistoryScreen({ navigation, route }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest } = useAuth();
  const narrativeId = route?.params?.narrativeId;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(
    async ({ requestedPage = 1, isRefresh = false, append = false } = {}) => {
      if (append) setLoadingMore(true);
      else if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const result = await authenticatedRequest((token) =>
          api.getNarrativeHistory(token, narrativeId, { page: requestedPage, page_size: 100 }),
        );
        setItems((current) => (append ? [...current, ...(result?.items || [])] : result?.items || []));
        setPage(result?.page || requestedPage);
        setTotalPages(result?.total_pages || 1);
      } catch (requestError) {
        setError(getErrorMessage(requestError, t));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [authenticatedRequest, narrativeId, t],
  );

  useEffect(() => {
    load();
  }, [load]);

  if (!narrativeId) return <InvalidRouteState navigation={navigation} title={t.narrativeHistory} />;
  if (loading && !items.length) return <FullScreenLoader label={t.loading} />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl onRefresh={() => load({ isRefresh: true })} refreshing={refreshing} tintColor={colors.orange} />}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.narrativeHistory} />
        <View style={styles.intro}>
          <AppText style={styles.description}>{t.noHistoryDescription}</AppText>
        </View>
        {error && !items.length ? <ErrorState actionLabel={t.retry} description={error} onRetry={() => load()} title={t.genericError} /> : null}
        {!error && !items.length ? <EmptyState description={t.noHistoryDescription} icon="time-outline" title={t.noHistoryTitle} /> : null}
        <View style={styles.list}>
          {items.map((revision) => (
            <View key={revision.id} style={styles.card}>
              <View style={styles.cardTop}>
                <StatusPill label={revisionLabel(revision.action, t)} tone="accent" />
                <AppText style={styles.meta}>{t.version} {revision.version}</AppText>
              </View>
              <AppText style={styles.content}>{revision.content}</AppText>
              <AppText style={styles.meta}>{formatDate(revision.changed_at, language)}</AppText>
            </View>
          ))}
        </View>
        {page < totalPages ? (
          <SecondaryButton
            label={t.loadMore}
            loading={loadingMore}
            onPress={() => load({ append: true, requestedPage: page + 1 })}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.xxl, gap: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  intro: { marginTop: spacing.xl, gap: spacing.xs },
  description: { maxWidth: 360 },
  list: { gap: spacing.md },
  card: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, gap: spacing.md, ...getShadows(colors).card },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  content: { color: colors.ink, fontSize: 15, lineHeight: 23 },
  meta: { color: colors.muted, fontSize: 12 },
});
