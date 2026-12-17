import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { formatDate, getPublicContentErrorMessage } from "../utils/errors";
import { layout, radii, spacing, getShadows } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { EmptyState, ErrorState, FullScreenLoader } from "../components/StateView";
import { ChoiceChip } from "../components/AdminComponents";
import { LanguageSelector } from "../components/LanguageSelector";
import { SecondaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function ApprovedNarrativesScreen({ navigation }) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(async ({ requestedPage = 1, isRefresh = false, append = false } = {}) => {
    if (append) setLoadingMore(true);
    else if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const result = await api.listPublishedNarratives({
        language: language === "rw" ? "rw" : "en",
        page: requestedPage,
        page_size: 20,
        ...(topic ? { topic } : {}),
      });
      const nextItems = result?.items || [];
      setItems((current) => (append ? [...current, ...nextItems] : nextItems));
      setPage(result?.page || requestedPage);
      setTotalPages(result?.total_pages || 1);
    } catch (requestError) {
      setError(getPublicContentErrorMessage(requestError, t));
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [language, t, topic]);

  useEffect(() => {
    load();
  }, [load]);

  const topics = Array.from(new Set([...items.map((item) => item.topic), topic].filter(Boolean)));

  if (loading && !items.length) return <FullScreenLoader label={t.loading} />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            onRefresh={() => load({ isRefresh: true })}
            refreshing={refreshing}
            tintColor={colors.orange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.approvedNarratives} />
        <View style={styles.intro}>
          <AppText style={styles.description}>{t.approvedNarrativesIntro}</AppText>
        </View>

        {topics.length ? (
          <View style={styles.filterSection}>
            <AppText style={styles.filterLabel}>{t.vaccineCategory}</AppText>
            <ScrollView contentContainerStyle={styles.filterRow} horizontal showsHorizontalScrollIndicator={false}>
              <ChoiceChip label={t.allTopics} onPress={() => setTopic("")} selected={!topic} />
              {topics.map((option) => (
                <ChoiceChip
                  key={option}
                  label={option}
                  onPress={() => setTopic(option)}
                  selected={topic === option}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {error && !items.length ? (
          <ErrorState
            actionLabel={t.retry}
            description={error}
            onRetry={() => load()}
            title={error === t.serviceUnavailable ? t.serviceUnavailable : t.genericError}
          />
        ) : null}
        {error && items.length ? <ErrorState actionLabel={t.retry} description={error} onRetry={() => load()} title={error === t.serviceUnavailable ? t.serviceUnavailable : t.genericError} /> : null}
        {!error && !items.length ? (
          <EmptyState
            description={t.noApprovedNarratives}
            icon="checkmark-circle-outline"
            title={t.approvedNarratives}
          />
        ) : null}
        <View style={styles.list}>
          {items.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.metaRow}>
                <AppText style={styles.topic}>{item.topic || t.vaccineCategory}</AppText>
                <AppText style={styles.meta}>{formatDate(item.published_at, language)}</AppText>
              </View>
              <AppText style={styles.message}>{item.published_content}</AppText>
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
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88, gap: spacing.lg },
  intro: { marginTop: spacing.xl, gap: spacing.sm },
  description: { color: colors.secondaryText, lineHeight: 23, maxWidth: 370 },
  filterSection: { gap: spacing.xs },
  filterLabel: { color: colors.muted, fontFamily: "DMSans_600SemiBold", fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase" },
  filterRow: { gap: spacing.xs, paddingVertical: spacing.xs },
  list: { gap: spacing.md },
  card: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, gap: spacing.md, ...getShadows(colors).card },
  metaRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  topic: { color: colors.primaryAccent, fontFamily: "DMSans_600SemiBold", fontSize: 13 },
  meta: { color: colors.muted, fontSize: 12 },
  message: { color: colors.primaryText, fontSize: 16, lineHeight: 25 },
});
