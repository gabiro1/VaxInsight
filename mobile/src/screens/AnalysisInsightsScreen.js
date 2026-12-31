import { RevealScreen } from "../components/FeedbackMotion";
import { InlineNotice } from "../components/InlineNotice";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import {
  AnalysisActionCard,
  AnalysisHeader,
  LimitationsCard,
  MetricTile,
  formatLabel,
  formatMetricValue,
} from "../components/AnalysisComponents";
import { AppText } from "../components/AppText";
import { TextButton } from "../components/PrimaryButton";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getErrorMessage } from "../utils/errors";
import {
  getShadows,
  layout,
  radii,
  spacing,
  typography,
} from "../theme/tokens";

const ANALYSIS_ROLES = new Set(["chw", "reviewer"]);

export function AnalysisInsightsScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const canUseAnalysis = ANALYSIS_ROLES.has(user?.role);
  const [summary, setSummary] = useState(null);
  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(canUseAnalysis);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (isRefresh = false) => {
      if (!canUseAnalysis) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const [nextSummary, nextModel] = await authenticatedRequest((token) =>
          Promise.all([
            api.getAnalysisDatasetSummary(token),
            api.getAnalysisModel(token),
          ]),
        );
        setSummary(nextSummary);
        setModel(nextModel);
      } catch (requestError) {
        setError(getErrorMessage(requestError, t));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authenticatedRequest, canUseAnalysis, t],
  );

  useEffect(() => {
    load();
  }, [load]);

  const labels = useMemo(
    () =>
      [...(summary?.labels || [])].sort(
        (left, right) => right.row_count - left.row_count,
      ),
    [summary?.labels],
  );
  const maxLabelCount = labels[0]?.row_count || 1;
  const splitCounts = summary?.split_counts || {};
  const maxSplitCount = Math.max(...Object.values(splitCounts).map(Number), 1);
  const testMetrics = model?.test_metrics || {};
  const validationMetrics = model?.validation_metrics || {};

  if (!canUseAnalysis) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalysisHeader navigation={navigation} />
          <ErrorState
            description={t.analysisNoAccessDescription}
            icon="lock-closed-outline"
            title={t.analysisNoAccessTitle}
          />
        </ScrollView>
      </RevealScreen>
    );
  }

  if (loading && !summary)
    return <FullScreenLoader variant="detail" label={t.loading} />;

  if (error && !summary) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalysisHeader navigation={navigation} />
          <ErrorState
            actionLabel={t.retry}
            description={error}
            onRetry={() => load()}
            title={t.genericError}
          />
        </ScrollView>
      </RevealScreen>
    );
  }

  return (
    <RevealScreen style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            onRefresh={() => load(true)}
            refreshing={refreshing}
            tintColor={colors.primaryAccent}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <AnalysisHeader navigation={navigation} />
        <View style={styles.intro}>
          <AppText accessibilityRole="header" variant="title">
            {t.analysisInsights}
          </AppText>
          <AppText style={styles.description}>
            {t.analysisInsightsIntro}
          </AppText>
        </View>

        {error ? <><InlineNotice message={error} /><TextButton label={t.retry} onPress={() => load(true)} /></> : null}

        <View style={styles.heroCard}>
          <View style={styles.heroBadge}>
            <Ionicons
              color={colors.primaryText}
              name="analytics-outline"
              size={15}
            />
            <AppText style={styles.heroBadgeText}>
              {t.analysisWorkspace}
            </AppText>
          </View>
          <AppText style={styles.heroTitle}>
            {model?.model_version || t.analysisModelVersion}
          </AppText>
          <AppText style={styles.heroDescription}>
            {model?.task || t.analysisTask}
          </AppText>
          <View style={styles.heroFooter}>
            <View style={styles.heroMeta}>
              <Ionicons
                color={colors.workspaceSecondary}
                name="shield-checkmark-outline"
                size={17}
              />
              <AppText style={styles.heroMetaText}>
                {t.analysisAuthorizedUse}
              </AppText>
            </View>
            <AppText style={styles.heroMethod}>
              {model?.explanation_method || "—"}
            </AppText>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <AppText variant="section">{t.analysisDataset}</AppText>
          <AppText style={styles.versionText}>
            {summary?.dataset_version}
          </AppText>
        </View>
        <View style={styles.metricGrid}>
          <MetricTile
            icon="documents-outline"
            label={t.analysisRecords}
            value={summary?.record_count == null ? "—" : Number(summary?.record_count).toLocaleString()}
          />
          <MetricTile
            icon="pricetag-outline"
            label={t.analysisLabels}
            value={labels.length}
          />
          <MetricTile
            icon="git-branch-outline"
            label={t.analysisTrainingRows}
            value={splitCounts.train == null ? "—" : Number(splitCounts.train).toLocaleString()}
          />
          <MetricTile
            icon="checkmark-done-outline"
            label={t.analysisTestRows}
            value={splitCounts.test == null ? "—" : Number(splitCounts.test).toLocaleString()}
          />
        </View>

        <View style={[styles.card, { borderColor: colors.border }]}>
          <View style={styles.cardHeading}>
            <Ionicons
              color={colors.secondaryText}
              name="git-network-outline"
              size={21}
            />
            <AppText variant="card">{t.analysisSplit}</AppText>
          </View>
          <View style={styles.barList}>
            {Object.entries(splitCounts).map(([split, count]) => (
              <View key={split} style={styles.distributionRow}>
                <View style={styles.distributionHeader}>
                  <AppText style={styles.distributionLabel}>
                    {formatLabel(split)}
                  </AppText>
                  <AppText style={styles.distributionValue}>
                    {Number(count).toLocaleString()}
                  </AppText>
                </View>
                <View
                  style={[
                    styles.track,
                    { backgroundColor: colors.surfaceSecondary },
                  ]}
                >
                  <View
                    style={[
                      styles.trackFill,
                      {
                        backgroundColor: colors.secondaryText,
                        width: `${Math.max(4, (Number(count) / maxSplitCount) * 100)}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
          {summary?.source_sha256 ? (
            <AppText style={styles.fingerprint}>
              {t.analysisSourceFingerprint}:{" "}
              {summary.source_sha256.slice(0, 12)}...
            </AppText>
          ) : null}
        </View>

        <View style={[styles.card, { borderColor: colors.border }]}>
          <View style={styles.cardHeading}>
            <Ionicons
              color={colors.secondaryText}
              name="bar-chart-outline"
              size={21}
            />
            <AppText variant="card">{t.analysisLabelDistribution}</AppText>
          </View>
          <View style={styles.barList}>
            {labels.map((item) => (
              <View key={item.label} style={styles.distributionRow}>
                <View style={styles.distributionHeader}>
                  <AppText style={styles.distributionLabel}>
                    {formatLabel(item.label)}
                  </AppText>
                  <AppText style={styles.distributionValue}>
                    {Number(item.row_count).toLocaleString()}
                  </AppText>
                </View>
                <View
                  style={[
                    styles.track,
                    { backgroundColor: colors.surfaceSecondary },
                  ]}
                >
                  <View
                    style={[
                      styles.trackFill,
                      {
                        backgroundColor: colors.information,
                        width: `${Math.max(4, (item.row_count / maxLabelCount) * 100)}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.card, { borderColor: colors.border }]}>
          <View style={styles.cardHeading}>
            <Ionicons
              color={colors.secondaryText}
              name="hardware-chip-outline"
              size={21}
            />
            <AppText variant="card">{t.analysisModelContext}</AppText>
          </View>
          <View style={styles.contextGrid}>
            <ContextItem
              label={t.analysisModelVersion}
              value={model?.model_version}
            />
            <ContextItem
              label={t.analysisSelectedModel}
              value={formatLabel(model?.selected_model)}
            />
            <ContextItem
              label={t.analysisExplanationMethod}
              value={model?.explanation_method}
            />
            <ContextItem
              label={t.analysisFeatureCount}
              value={
                model?.feature_count
                  ? Number(model.feature_count).toLocaleString()
                  : t.analysisPrecomputed
              }
            />
          </View>
          <View style={styles.metricSection}>
            <AppText style={styles.subheading}>{t.analysisTest}</AppText>
            <View style={styles.metricLine}>
              <AppText style={styles.metricLineLabel}>
                {t.analysisMacroF1}
              </AppText>
              <AppText style={styles.metricLineValue}>
                {formatMetricValue(testMetrics.macro_f1, "macro_f1")}
              </AppText>
            </View>
            <View style={styles.metricLine}>
              <AppText style={styles.metricLineLabel}>
                {t.analysisMicroF1}
              </AppText>
              <AppText style={styles.metricLineValue}>
                {formatMetricValue(testMetrics.micro_f1, "micro_f1")}
              </AppText>
            </View>
            <View style={styles.metricLine}>
              <AppText style={styles.metricLineLabel}>
                {t.analysisRocAuc}
              </AppText>
              <AppText style={styles.metricLineValue}>
                {formatMetricValue(testMetrics.roc_auc_macro, "roc_auc_macro")}
              </AppText>
            </View>
            <AppText style={styles.metricNote}>{t.analysisScoresNote}</AppText>
          </View>
          <View style={styles.metricSection}>
            <AppText style={styles.subheading}>{t.analysisValidation}</AppText>
            <AppText style={styles.validationSummary}>
              {t.analysisMacroF1}:{" "}
              {formatMetricValue(validationMetrics.macro_f1, "macro_f1")},{" "}
              {t.analysisRows}:{" "}
              {Number(validationMetrics.rows || 0).toLocaleString()}
            </AppText>
          </View>
        </View>

        <View style={styles.actionList}>
          <AnalysisActionCard
            actionLabel={t.analysisStart}
            description={t.analysisPredictionIntro}
            icon="analytics-outline"
            onPress={() => navigation.navigate("AnalysisPrediction")}
            title={t.analysisPrediction}
          />
          <AnalysisActionCard
            actionLabel={t.analysisViewGlobal}
            description={t.analysisGlobalIntro}
            icon="globe-outline"
            onPress={() => navigation.navigate("AnalysisGlobalExplanation")}
            title={t.analysisGlobal}
          />
          <AnalysisActionCard
            actionLabel={t.analysisViewLimitations}
            description={t.analysisAboutIntro}
            icon="information-circle-outline"
            onPress={() => navigation.navigate("AnalysisAbout")}
            title={t.analysisAbout}
          />
        </View>

        <LimitationsCard
          limitations={summary?.limitations || model?.limitations}
          responsibleUse={model?.responsible_use}
        />
      </ScrollView>
    </RevealScreen>
  );
}

function ContextItem({ label, value }) {
  const { colors } = useTheme();
  return (
    <View style={stylesContext.item}>
      <AppText style={[stylesContext.label, { color: colors.mutedText }]}>
        {label}
      </AppText>
      <AppText
        numberOfLines={2}
        style={[stylesContext.value, { color: colors.primaryText }]}
      >
        {value || "-"}
      </AppText>
    </View>
  );
}

const stylesContext = StyleSheet.create({
  item: { flex: 1, minWidth: 132, gap: 3 },
  label: { fontSize: 11, lineHeight: 16 },
  value: {
    fontFamily: typography.family.bodySemibold,
    fontSize: 13,
    lineHeight: 18,
  },
});

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    scroll: {
      flexGrow: 1,
      padding: layout.gutter,
      paddingBottom: spacing.huge + 88,
      gap: spacing.lg,
    },
    intro: { marginTop: spacing.xl, gap: spacing.sm },
    description: { color: colors.secondaryText, lineHeight: 23, maxWidth: 380 },
    inlineError: { color: colors.error, lineHeight: 20 },
    heroCard: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.workspaceSurface,
      gap: spacing.sm,
      ...getShadows(colors).card,
    },
    heroBadge: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.pill,
      backgroundColor: colors.surface,
    },
    heroBadgeText: {
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 12,
      letterSpacing: 0.4,
    },
    heroTitle: {
      color: colors.workspaceText,
      fontFamily: typography.family.display,
      fontSize: 30,
      lineHeight: 36,
      marginTop: spacing.sm,
    },
    heroDescription: { color: colors.workspaceSecondary, lineHeight: 22 },
    heroFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.whiteScrim,
      paddingTop: spacing.md,
      marginTop: spacing.sm,
    },
    heroMeta: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    heroMetaText: { color: colors.workspaceSecondary, fontSize: 12 },
    heroMethod: {
      color: colors.workspaceText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    versionText: { color: colors.mutedText, fontSize: 12 },
    metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    card: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      borderWidth: 1,
      gap: spacing.md,
      ...getShadows(colors).card,
    },
    cardHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    barList: { gap: spacing.md },
    distributionRow: { gap: spacing.xs },
    distributionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    distributionLabel: {
      flex: 1,
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 13,
    },
    distributionValue: {
      color: colors.secondaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 13,
    },
    track: { height: 8, borderRadius: radii.pill, overflow: "hidden" },
    trackFill: { height: "100%", borderRadius: radii.pill },
    fingerprint: { color: colors.mutedText, fontSize: 11, lineHeight: 16 },
    contextGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
    metricSection: {
      gap: spacing.sm,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    subheading: {
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 13,
    },
    metricLine: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    metricLineLabel: { color: colors.secondaryText },
    metricLineValue: {
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
    },
    metricNote: { color: colors.warning, fontSize: 12, lineHeight: 18 },
    validationSummary: { color: colors.secondaryText, lineHeight: 21 },
    actionList: { gap: spacing.sm },
  });
