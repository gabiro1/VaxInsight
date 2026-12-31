import { useArticlePreview } from "../context/ArticlePreview";
import { PrivateVaccineReader, VaccineReader } from "./VaccineReader";
import { ArticleBody, ArticleHeading, ArticleScroll } from "../components/RouteMotion";
import { SafeAreaView } from "react-native-safe-area-context";
import { RevealScreen } from "../components/FeedbackMotion";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import { ReportArticle } from "./ArticleReportScreens";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { formatDate, getErrorMessage, getPublicContentErrorMessage } from "../utils/errors";
import { getShadows, layout, radii, spacing, typography } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { LanguageSelector } from "../components/LanguageSelector";
import { SecondaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function VaccineArticleDetailScreen({ navigation, route }) {
  const drafts = useArticlePreview()?.articles;
  const { slug, preview, knowledge } = route?.params || {};
  const name = knowledge?.vaccine?.trim().toLowerCase();
  const aliases = { "measles-rubella": "mr", pentavalent: "dtp-hepb-hib", tt: "tt-td" };
  const draftSlug = preview ? slug : aliases[name] || name;
  const draft = drafts?.find(item => item.slug === draftSlug);
  if (preview || draft) return <PrivateVaccineReader navigation={navigation} article={draft} list={drafts} />;
  if (slug) return <VaccineReader navigation={navigation} slug={slug} />;
  return <LegacyDetail navigation={navigation} route={route} />;
}

function LegacyDetail({ navigation, route }) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const contentId = route?.params?.contentId;
  const knowledge = route?.params?.knowledge;
  const [item, setItem] = useState(null);
  const [knowledgeEntries, setKnowledgeEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [linkError, setLinkError] = useState("");

  const load = useCallback(async () => {
    if (!contentId && !knowledge) {
      setError(t.notFound);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      if (knowledge) {
        const entries = await api.listVaxInfoKnowledge({
          topic: knowledge.topic,
          vaccine: knowledge.vaccine,
        });
        const rows = entries?.length ? entries : [knowledge];
        setKnowledgeEntries(rows);
        setItem({ id: knowledge.id, title: knowledge.vaccine, category: knowledge.topic });
      } else {
        const result = await api.getVaccineContent(contentId);
        setItem(result);
        setKnowledgeEntries([]);
      }
    } catch (requestError) {
      setError(getPublicContentErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [contentId, knowledge, t]);

  useEffect(() => {
    load();
  }, [load]);

  const openSource = async () => {
    if (!item?.source?.url) return;
    setLinkError("");
    try {
      await Linking.openURL(item.source.url);
    } catch (error) {
      setLinkError(getErrorMessage(error, t));
    }
  };

  const preview = route?.params?.previewTitle;
  if (loading && !preview) return <FullScreenLoader variant="detail" label={t.loading} />;

  if (!loading && (error || !item)) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ErrorState actionLabel={t.retry} description={error || t.notFound} onRetry={load} title={error === t.serviceUnavailable ? t.serviceUnavailable : t.genericError} />
        <View style={styles.backRow}><TextButton label={t.back} onPress={() => navigation.goBack()} /></View>
      </RevealScreen>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ArticleScroll contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.articleDetails} />

        {knowledge ? (
          <ArticleBody style={{ gap: spacing.lg }}>
            <AppText variant="label" style={{ color: colors.accentText }}>{knowledge.topic}</AppText>
            <ArticleHeading title={knowledge.vaccine} titleStyle={styles.articleTitle} />
            {loading && <ActivityIndicator accessibilityLabel={t.loading} color={colors.accentText} />}
            {knowledgeEntries.map(entry => (
              <View key={entry.id} style={styles.knowledgeSection}>
                <AppText selectable style={styles.body}>{entry.detail}</AppText>
                {!!entry.practical_note && <AppText style={styles.practicalNote}>{entry.practical_note}</AppText>}
                <AppText style={styles.meta}>{entry.evidence_status}</AppText>
              </View>
            ))}
            <AppText variant="section">{t.sourceAttribution}</AppText>
            {[...new Set(knowledgeEntries.flatMap(entry => (entry.source_urls || "").split("|").map(url => url.trim()).filter(url => /^https?:\/\//i.test(url))))].map(url =>
              <AppText key={url} accessibilityRole="link" style={{ color: colors.accentText, lineHeight: 23 }}
                onPress={() => Linking.openURL(url).catch(error => setLinkError(getErrorMessage(error, t)))}>
                {url}
              </AppText>
            )}
            {!!linkError && <InlineNotice message={linkError} />}
          </ArticleBody>
        ) : <View style={styles.articleCard}>
          <ArticleHeading title={item?.title || preview} titleStyle={styles.articleTitle} />
          <ArticleBody style={{ gap: spacing.md }}>
          {loading ? <ActivityIndicator accessibilityLabel={t.loading} color={colors.accentText} /> : <>
          <AppText style={styles.category}>{item.category}</AppText>
          <View style={styles.metadata}>
            <View style={styles.metaRow}>
              <Ionicons color={colors.secondaryText} name="business-outline" size={17} />
              <AppText style={styles.meta}>{item.source?.name || item.source?.authority}</AppText>
            </View>
            {item.published_at ? (
              <View style={styles.metaRow}>
                <Ionicons color={colors.secondaryText} name="calendar-outline" size={17} />
                <AppText style={styles.meta}>{t.publishedAt}: {formatDate(item.published_at, language)}</AppText>
              </View>
            ) : null}
          </View>
          <View style={styles.rule} />
          {item.summary ? <AppText variant="card">{item.summary}</AppText> : null}
          <AppText style={styles.body}>{item.body}</AppText>
          </>}
          </ArticleBody>
        </View>}

        {!loading && !knowledge && <ArticleBody style={{ gap: spacing.lg }}>
        {!knowledgeEntries.length ? <ReportArticle key={item.id + ':' + item.version} article={item} reload={load} /> : null}
        <View style={styles.sourceCard}>
          <View style={styles.sourceHeading}>
            <Ionicons color={colors.secondaryText} name="shield-checkmark-outline" size={22} />
            <AppText variant="card">{t.sourceAttribution}</AppText>
          </View>
          <AppText style={styles.meta}>{item.source?.authority}</AppText>
          <AppText style={styles.meta}>{item.source?.jurisdiction}</AppText>
          {linkError ? <InlineNotice message={linkError} /> : null}
          {item.source?.url ? (
            <SecondaryButton label={t.openSourceLink} onPress={openSource} />
          ) : (
            <AppText style={styles.meta}>{t.sourceLinkUnavailable}</AppText>
          )}
        </View>
        </ArticleBody>}
      </ArticleScroll>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.xxl, gap: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  intro: { marginTop: spacing.xl, gap: spacing.xs },
  category: { color: colors.secondaryText, fontFamily: typography.family.bodySemibold, textTransform: "capitalize" },
  articleCard: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, gap: spacing.md, ...getShadows(colors).card },
  articleTitle: { fontSize: 25, lineHeight: 31 },
  metadata: { gap: spacing.xs },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  meta: { color: colors.secondaryText, fontSize: 13, lineHeight: 19 },
  rule: { height: 1, backgroundColor: colors.border },
  body: { color: colors.primaryText, fontSize: 17, lineHeight: 28 },
  practicalNote: { color: colors.primaryText, lineHeight: 25, fontFamily: typography.family.bodySemibold },
  knowledgeSection: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  sourceCard: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  sourceHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  backRow: { alignItems: "center", paddingBottom: spacing.xl },
});
