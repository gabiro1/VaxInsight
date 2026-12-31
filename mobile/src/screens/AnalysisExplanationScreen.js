import { RevealScreen } from "../components/FeedbackMotion";
import { InlineNotice } from "../components/InlineNotice";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import { AnalysisHeader, ContributionRow, LimitationsCard, ScoreBar, formatLabel } from "../components/AnalysisComponents";
import { AppText } from "../components/AppText";
import { ErrorState, EmptyState, FullScreenLoader } from "../components/StateView";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getErrorMessage } from "../utils/errors";
import { layout, radii, spacing, typography } from "../theme/tokens";

const ANALYSIS_ROLES = new Set(["chw", "reviewer"]);

export function AnalysisExplanationScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const text = route?.params?.text || "";
  const canUseAnalysis = ANALYSIS_ROLES.has(user?.role);
  const [result, setResult] = useState(null);
  const [selectedLabel, setSelectedLabel] = useState("");
  const [loading, setLoading] = useState(Boolean(text && canUseAnalysis));
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!text || !canUseAnalysis) return;
    setLoading(true);
    setError("");
    try {
      const nextResult = await authenticatedRequest((token) =>
        api.getLocalAnalysisExplanation(token, { text, top_k: 5 }),
      );
      setResult(nextResult);
      const firstPredicted = nextResult.explanations?.find((item) => item.predicted);
      setSelectedLabel(firstPredicted?.label || nextResult.explanations?.[0]?.label || "");
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, canUseAnalysis, t, text]);

  useEffect(() => {
    load();
  }, [load]);

  const selectedExplanation = useMemo(
    () => result?.explanations?.find((item) => item.label === selectedLabel) || result?.explanations?.[0],
    [result?.explanations, selectedLabel],
  );

  if (!canUseAnalysis) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalysisHeader navigation={navigation} />
          <ErrorState description={t.analysisNoAccessDescription} icon="lock-closed-outline" title={t.analysisNoAccessTitle} />
        </ScrollView>
      </RevealScreen>
    );
  }

  if (!text) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalysisHeader navigation={navigation} />
          <ErrorState actionLabel={t.analysisBackToResults} description={t.analysisTextMissing} onRetry={() => navigation.goBack()} title={t.analysisExplanationMissing} />
        </ScrollView>
      </RevealScreen>
    );
  }

  if (loading && !result) return <FullScreenLoader variant="detail" label={t.analysisExplanationLoading} />;

  if (error && !result) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalysisHeader navigation={navigation} />
          <ErrorState actionLabel={t.retry} description={error} onRetry={load} title={t.genericError} />
        </ScrollView>
      </RevealScreen>
    );
  }

  return (
    <RevealScreen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <AnalysisHeader navigation={navigation} />
        <View style={styles.intro}>
          <View style={styles.eyebrowRow}>
            <Ionicons color={colors.secondaryText} name="help-circle-outline" size={18} />
            <AppText style={styles.eyebrow}>{result?.explanation_method}</AppText>
          </View>
          <AppText accessibilityRole="header" variant="title">{t.analysisWhyResult}</AppText>
          <AppText style={styles.description}>{t.analysisExplanationIntro}</AppText>
        </View>

        {error ? <InlineNotice message={error} /> : null}

        <View style={styles.noticeCard}>
          <Ionicons color={colors.information} name="eye-off-outline" size={21} />
          <AppText style={styles.noticeText}>{t.analysisTextNotDisplayed}</AppText>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeading}>
            <Ionicons color={colors.secondaryText} name="layers-outline" size={21} />
            <AppText variant="card">{t.analysisSelectTheme}</AppText>
          </View>
          <ScrollView contentContainerStyle={styles.chipRow} horizontal showsHorizontalScrollIndicator={false}>
            {(result?.explanations || []).map((item) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item.label === selectedLabel }}
                key={item.label}
                onPress={() => setSelectedLabel(item.label)}
                style={[styles.chip, item.label === selectedLabel && styles.selectedChip]}
              >
                <AppText style={[styles.chipText, item.label === selectedLabel && styles.selectedChipText]}>{formatLabel(item.label)}</AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {selectedExplanation ? (
          <View style={styles.card}>
            <View style={styles.sectionHeading}>
              <View style={styles.headingIcon}>
                <Ionicons color={colors.secondaryText} name="analytics-outline" size={20} />
              </View>
              <View style={styles.headingCopy}>
                <AppText variant="section">{formatLabel(selectedExplanation.label)}</AppText>
                <AppText style={styles.sectionDescription}>{t.analysisContributionDescription}</AppText>
              </View>
            </View>
            <ScoreBar
              label={t.analysisModelScore}
              predicted={selectedExplanation.predicted}
              value={selectedExplanation.model_score_probability}
            />
            <View style={styles.statGrid}>
              <Stat label={t.analysisBaseScore} value={Number(selectedExplanation.base_value_log_odds).toFixed(3)} />
              <Stat label={t.analysisExplainedScore} value={Number(selectedExplanation.shap_sum_log_odds).toFixed(3)} />
              <Stat label={t.analysisAdditivity} value={Number(selectedExplanation.additivity_error).toExponential(2)} />
            </View>
            <View style={styles.divider} />
            <AppText style={styles.subheading}>{t.analysisFeatureContribution}</AppText>
            {selectedExplanation.contributions?.length ? (
              <View style={styles.contributionList}>
                {selectedExplanation.contributions.map((contribution) => (
                  <ContributionRow
                    direction={contribution.direction}
                    feature={contribution.feature}
                    key={`${selectedExplanation.label}-${contribution.rank}-${contribution.feature}`}
                    shapValue={contribution.shap_value}
                    tfidfValue={contribution.tfidf_value}
                  />
                ))}
              </View>
            ) : (
              <EmptyState description={t.analysisNoContributionsDescription} icon="remove-circle-outline" title={t.analysisNoContributions} />
            )}
          </View>
        ) : null}

        <LimitationsCard limitations={result?.limitations} responsibleUse={result?.responsible_use} />
      </ScrollView>
    </RevealScreen>
  );
}

function Stat({ label, value }) {
  const { colors } = useTheme();
  return (
    <View style={stylesStat.item}>
      <AppText style={[stylesStat.label, { color: colors.mutedText }]}>{label}</AppText>
      <AppText style={[stylesStat.value, { color: colors.primaryText }]}>{value}</AppText>
    </View>
  );
}

const stylesStat = StyleSheet.create({
  item: { flex: 1, minWidth: 90, gap: 3 },
  label: { fontSize: 11, lineHeight: 16 },
  value: { fontFamily: typography.family.bodySemibold, fontSize: 14 },
});

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88, gap: spacing.lg },
  intro: { marginTop: spacing.xl, gap: spacing.sm },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  eyebrow: { color: colors.secondaryText, fontFamily: typography.family.bodySemibold, fontSize: 12 },
  description: { color: colors.secondaryText, lineHeight: 23, maxWidth: 380 },
  inlineError: { color: colors.error, lineHeight: 20 },
  noticeCard: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  noticeText: { flex: 1, color: colors.secondaryText, lineHeight: 21 },
  card: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.lg },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  headingIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary },
  headingCopy: { flex: 1, gap: spacing.xxs },
  sectionDescription: { color: colors.secondaryText, lineHeight: 20 },
  chipRow: { gap: spacing.xs, paddingVertical: spacing.xxs },
  chip: { minHeight: 42, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
  selectedChip: { backgroundColor: colors.accentBackground, borderColor: colors.primaryAccent },
  chipText: { color: colors.secondaryText, fontFamily: typography.family.bodySemibold, fontSize: 12 },
  selectedChipText: { color: colors.accentText },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  divider: { height: 1, backgroundColor: colors.border },
  subheading: { color: colors.primaryText, fontFamily: typography.family.bodySemibold, fontSize: 14 },
  contributionList: { gap: spacing.lg },
});
