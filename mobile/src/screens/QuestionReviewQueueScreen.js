import { RevealScreen } from "../components/FeedbackMotion";
import { reviewLabels } from "./AnswerReview";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, FlatList, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { EmptyState, ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { LanguageSelector } from "../components/LanguageSelector";
import { TextButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { getErrorMessage, questionStatusLabel } from "../utils/errors";

export function QuestionReviewQueueScreen({ navigation }) {
  const { language, t } = useLanguage();
  const { authenticatedRequest, user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [nextOffset, setNextOffset] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const generation = useRef(0);
  const load = useCallback(
    async (isRefresh = false, offset = 0) => {
      const version = ++generation.current;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const result = await authenticatedRequest((token) =>
          api.listQuestionReviewQueue(token, { offset, limit: 26 }),
        );
        if (version !== generation.current) return;
        const page = (result || []).slice(0, 25);
        setNextOffset(result?.length > 25 ? offset + 25 : null);
        setItems(previous => offset
          ? [...new Map([...previous, ...page].map(item => [item.question.id, item])).values()]
          : page);
      } catch (requestError) {
        if (version === generation.current) setError(getErrorMessage(requestError, t));
      } finally {
        if (version === generation.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [authenticatedRequest, t],
  );

  useEffect(() => {
    load();
  }, [load]);

  if (user?.role !== "reviewer") {
    return (
      <RevealScreen style={styles.safeArea}>
        <ErrorState description={t.notAuthorized} title={t.notAuthorized} />
      </RevealScreen>
    );
  }

  if (loading && !items.length) return <FullScreenLoader label={t.loading} />;

  return (
    <RevealScreen style={styles.safeArea}>
      <FlatList
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            onRefresh={() => load(true)}
            refreshing={refreshing}
            tintColor={colors.orange}
          />
        }
        showsVerticalScrollIndicator={false}
        data={items}
        initialNumToRender={8}
        windowSize={7}
        keyExtractor={item => item.question.id}
        ListHeaderComponent={<View style={styles.list}>
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.aiReviewQueueTitle} />
        {error && items.length ? <InlineNotice message={error} /> : null}
        {error && !items.length ? (
          <ErrorState
            actionLabel={t.retry}
            description={error}
            onRetry={() => load()}
            title={t.genericError}
          />
        ) : null}
        {!error && !items.length ? (
          <EmptyState
            description={t.noQuestionsForReviewDescription}
            icon="checkmark-done-outline"
            title={t.noQuestionsForReviewTitle}
          />
        ) : null}
        </View>}
        renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.question.content}
              key={item.question.id}
              onPress={() =>
                navigation.navigate("QuestionReviewDetail", {
                  questionId: item.question.id,
                })
              }
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={styles.cardTop}>
                <StatusPill
                  label={questionStatusLabel(item.question.status, t)}
                  tone="accent"
                />
                <Ionicons color={colors.muted} name="chevron-forward" size={19} />
              </View>
              <AppText numberOfLines={5} style={styles.content}>
                {item.question.content}
              </AppText>
              <AppText style={styles.meta}>
                {item.latest_analysis?.status === "ready"
                  ? (reviewLabels[language] || reviewLabels.en)[item.reviewed_at ? 0 : 1]
                  : t.aiUnavailableTitle}
              </AppText>
            </Pressable>
        )}
        ListFooterComponent={nextOffset !== null && !loading && !refreshing
          ? <TextButton label={t.loadMore} onPress={() => load(false, nextOffset)} />
          : null}
      />
    </RevealScreen>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  scroll: {
    flexGrow: 1,
    padding: layout.gutter,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  intro: { marginTop: spacing.xl, gap: spacing.sm },
  description: { maxWidth: 370 },
  list: { gap: spacing.md },
  card: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  content: { color: colors.ink, fontSize: 16, lineHeight: 24 },
  meta: { color: colors.muted, fontSize: 12 },
});
