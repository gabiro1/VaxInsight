import { RevealScreen } from "../components/FeedbackMotion";
import { InlineNotice } from "../components/InlineNotice";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import { AnalysisHeader, ContributionRow, LimitationsCard, formatLabel } from "../components/AnalysisComponents";
import { AppText } from "../components/AppText";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getErrorMessage } from "../utils/errors";
import { layout, radii, spacing, typography } from "../theme/tokens";

const ANALYSIS_ROLES = new Set(["chw", "reviewer"]);

export function AnalysisGlobalExplanationScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const canUseAnalysis = ANALYSIS_ROLES.has(user?.role);
  const [result, setResult] = useState(null);
  const [selectedLabel, setSelectedLabel] = useState("");
  const [loading, setLoading] = useState(canUseAnalysis);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!canUseAnalysis) return;
    setLoading(true);
    setError("");
    try {
      const nextResult = await authenticatedRequest((token) =>
        api.getGlobalAnalysisExplanation(token, { top_k: 5 }),
      );
      setResult(nextResult);
      setSelectedLabel(nextResult.labels?.[0]?.label || "");
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, canUseAnalysis, t]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = result?.labels?.find((item) => item.label === selectedLabel) || result?.labels?.[0];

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

  if (loading && !result) return <FullScreenLoader variant="detail" label={t.loading} />;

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
            <Ionicons color={colors.secondaryText} name="globe-outline" size={18} />
            <AppText style={styles.eyebrow}>{result?.explanation_method}</AppText>
          </View>
          <AppText accessibilityRole="header" variant="title">{t.analysisGlobal}</AppText>
          <AppText style={styles.description}>{t.analysisGlobalIntro}</AppText>
        </View>

        {error ? <InlineNotice message={error} /> : null}

        <View style={styles.metricsCard}>
          <Metric label={t.analysisFeatureCount} value={Number(result?.feature_count || 0).toLocaleString()} />
          <Metric label={t.analysisRowsExplained} value={Number(result?.rows_explained || 0).toLocaleString()} />
          <Metric label={t.analysisBackgroundRows} value={Number(result?.background_rows || 0).toLocaleString()} />
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeading}>
            <Ionicons color={colors.secondaryText} name="layers-outline" size={21} />
            <View style={styles.headingCopy}>
              <AppText variant="card">{t.analysisSelectTheme}</AppText>
              <AppText style={styles.sectionDescription}>{t.analysisGlobalLabelIntro}</AppText>
            </View>
          </View>
          <ScrollView contentContainerStyle={styles.chipRow} horizontal showsHorizontalScrollIndicator={false}>
            {(result?.labels || []).map((item) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item.label === selected?.label }}
                key={item.label}
                onPress={() => setSelectedLabel(item.label)}
                style={[styles.chip, item.label === selected?.label && styles.selectedChip]}
              >
                <AppText style={[styles.chipText, item.label === selected?.label && styles.selectedChipText]}>{formatLabel(item.label)}</AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {selected ? (
          <View style={styles.card}>
            <View style={styles.sectionHeading}>
              <View style={styles.headingIcon}>
                <Ionicons color={colors.secondaryText} name="bar-chart-outline" size={20} />
              </View>
              <View style={styles.headingCopy}>
                <AppText variant="section">{formatLabel(selected.label)}</AppText>
                <AppText style={styles.sectionDescription}>{t.analysisGlobalFeatureIntro}</AppText>
              </View>
            </View>
            <View style={styles.featureList}>
              {(selected.top_features || []).map((feature) => (
                <ContributionRow
                  direction={feature.mean_shap >= 0 ? "increases_model_score" : "decreases_model_score"}
                  feature={feature.feature}
                  key={`${selected.label}-${feature.rank}-${feature.feature}`}
                  shapValue={feature.mean_shap}
                />
              ))}
            </View>
          </View>
        ) : null}

        <LimitationsCard limitations={result?.limitations} responsibleUse={result?.responsible_use} />
      </ScrollView>
    </RevealScreen>
  );
}

function Metric({ label, value }) {
  const { colors } = useTheme();
  return (
    <View style={metricStyles.item}>
      <AppText style={[metricStyles.value, { color: colors.primaryText }]}>{value}</AppText>
      <AppText style={[metricStyles.label, { color: colors.secondaryText }]}>{label}</AppText>
    </View>
  );
}

const metricStyles = StyleSheet.create({
  item: { flex: 1, minWidth: 90, gap: 3 },
  value: { fontFamily: typography.family.display, fontSize: 24, lineHeight: 29 },
  label: { fontSize: 12, lineHeight: 17 },
});

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88, gap: spacing.lg },
  intro: { marginTop: spacing.xl, gap: spacing.sm },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  eyebrow: { color: colors.secondaryText, fontFamily: typography.family.bodySemibold, fontSize: 12 },
  description: { color: colors.secondaryText, lineHeight: 23, maxWidth: 380 },
  inlineError: { color: colors.error, lineHeight: 20 },
  metricsCard: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  card: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.lg },
  sectionHeading: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  headingIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary },
  headingCopy: { flex: 1, gap: spacing.xxs },
  sectionDescription: { color: colors.secondaryText, lineHeight: 20 },
  chipRow: { gap: spacing.xs, paddingVertical: spacing.xxs },
  chip: { minHeight: 42, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
  selectedChip: { backgroundColor: colors.accentBackground, borderColor: colors.primaryAccent },
  chipText: { color: colors.secondaryText, fontFamily: typography.family.bodySemibold, fontSize: 12 },
  selectedChipText: { color: colors.accentText },
  featureList: { gap: spacing.lg },
});
