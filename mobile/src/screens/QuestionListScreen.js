import { RevealScreen } from "../components/FeedbackMotion";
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
import { PrimaryButton, TextButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { formatDate, getErrorMessage, questionStatusLabel } from "../utils/errors";

export function QuestionListScreen({ navigation }) {
  const { language, t } = useLanguage();
  const { authenticatedRequest } = useAuth();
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
        const result = await authenticatedRequest((token) => api.listQuestions(token, { offset, limit: 26 }));
        if (version !== generation.current) return;
        const page = (result || []).slice(0, 25);
        setNextOffset(result?.length > 25 ? offset + 25 : null);
        setItems(previous => offset
          ? [...new Map([...previous, ...page].map(item => [item.id, item])).values()]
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
        keyExtractor={item => item.id}
        ListHeaderComponent={<View style={styles.list}>
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.myQuestions} />
        <View style={styles.intro}>
          <AppText style={styles.description}>{t.vaccineQuestionsIntro}</AppText>
        </View>
        <PrimaryButton
           icon={<Ionicons color={colors.primaryButtonText} name="add" size={19} />}
          label={t.askQuestion}
          onPress={() => navigation.navigate("QuestionComposer")}
        />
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
            description={t.noQuestionsDescription}
            icon="help-circle-outline"
            title={t.noQuestionsTitle}
          />
        ) : null}
        </View>}
        renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.content}
              key={item.id}
              onPress={() =>
                navigation.navigate("QuestionDetail", { questionId: item.id })
              }
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={styles.cardTop}>
                <StatusPill
                  label={questionStatusLabel(item.status, t)}
                  tone={item.status === "responded" ? "success" : "accent"}
                />
                <Ionicons color={colors.muted} name="chevron-forward" size={19} />
              </View>
              <AppText numberOfLines={4} style={styles.content}>
                {item.content}
              </AppText>
              <AppText style={styles.meta}>
                {formatDate(item.updated_at || item.created_at, language)}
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
    paddingBottom: spacing.huge + 88,
    gap: spacing.lg,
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
