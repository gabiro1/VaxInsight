import { comparePredictionScores } from "../utils/analysisScore";
import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AnalysisHeader, LimitationsCard, ScoreBar, formatLabel } from "../components/AnalysisComponents";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { ErrorState } from "../components/StateView";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { buildAnalysisReport } from "../utils/analysisReport";
import { layout, radii, spacing, typography } from "../theme/tokens";

const ANALYSIS_ROLES = new Set(["chw", "reviewer"]);

export function AnalysisResultsScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { user } = useAuth();
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState("");
  const prediction = route?.params?.prediction;
  const text = route?.params?.text || "";
  const canUseAnalysis = ANALYSIS_ROLES.has(user?.role);
  const predictions = useMemo(
    () => [...(prediction?.predictions || [])].sort(comparePredictionScores),
    [prediction?.predictions],
  );
  const predicted = predictions.filter((item) => item.predicted);

  const shareReport = async () => {
    if (!prediction) return;
    setSharing(true);
    setShareError("");
    try {
      await Share.share({
        message: buildAnalysisReport({ prediction, predictions, labels: t }),
        title: t.analysisReportTitle,
      });
    } catch (_error) {
      setShareError(t.analysisShareFailed);
    } finally {
      setSharing(false);
    }
  };

  if (!canUseAnalysis) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalysisHeader navigation={navigation} />
          <ErrorState description={t.analysisNoAccessDescription} icon="lock-closed-outline" title={t.analysisNoAccessTitle} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!prediction) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalysisHeader navigation={navigation} />
          <ErrorState description={t.analysisResultsMissing} onRetry={() => navigation.replace("AnalysisPrediction")} title={t.genericError} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <AnalysisHeader navigation={navigation} />
        <View style={styles.intro}>
          <AppText accessibilityRole="header" variant="title">{t.analysisPredictionResults}</AppText>
          <AppText style={styles.description}>{t.analysisPredictionResultsIntro}</AppText>
        </View>

        <View style={styles.modelLine}>
          <View style={styles.modelBadge}>
            <Ionicons color={colors.primaryAccent} name="hardware-chip-outline" size={17} />
            <AppText style={styles.modelBadgeText}>{prediction.model_version}</AppText>
          </View>
          <AppText style={styles.taskText}>{t.analysisModelScore}</AppText>
        </View>

        <View style={[styles.summaryCard, predicted.length ? styles.summaryPositive : styles.summaryNeutral]}>
          <View style={[styles.summaryIcon, { backgroundColor: predicted.length ? colors.successBackground : colors.surfaceSecondary }]}>
            <Ionicons color={predicted.length ? colors.success : colors.mutedText} name={predicted.length ? "checkmark-circle-outline" : "remove-circle-outline"} size={28} />
          </View>
          <View style={styles.summaryCopy}>
            <AppText variant="card">{predicted.length ? t.analysisThemesFound.replace("{count}", String(predicted.length)) : t.analysisNoThemes}</AppText>
            <AppText style={styles.summaryDescription}>{t.analysisResultsSummary}</AppText>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeading}>
            <View style={styles.headingIcon}>
              <Ionicons color={colors.primaryAccent} name="bar-chart-outline" size={20} />
            </View>
            <View style={styles.headingCopy}>
              <AppText variant="section">{t.analysisModelScores}</AppText>
              <AppText style={styles.sectionDescription}>{t.analysisScoresDescription}</AppText>
            </View>
          </View>
          <View style={styles.scoreList}>
            {predictions.map((item) => (
              <ScoreBar
                key={item.label}
                label={formatLabel(item.label)}
                predicted={item.predicted}
                value={item.model_score_probability}
              />
            ))}
          </View>
        </View>

        <View style={styles.actionStack}>
          {shareError ? <InlineNotice message={shareError} /> : null}
          <PrimaryButton
            disabled={!text}
            icon={<Ionicons color={colors.primaryButtonText} name="help-circle-outline" size={19} />}
            label={t.analysisWhyResult}
            onPress={() => navigation.navigate("AnalysisExplanation", { text })}
          />
          <SecondaryButton label={t.analysisViewGlobal} onPress={() => navigation.navigate("AnalysisGlobalExplanation")} />
          <SecondaryButton label={t.analysisShareReport} loading={sharing} onPress={shareReport} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.analysisRunAgain}
            onPress={() => navigation.replace("AnalysisPrediction")}
            style={({ pressed }) => [styles.runAgain, pressed && styles.pressed]}
          >
            <Ionicons color={colors.primaryAccent} name="refresh-outline" size={18} />
            <AppText style={styles.runAgainLabel}>{t.analysisRunAgain}</AppText>
          </Pressable>
        </View>

        <LimitationsCard limitations={prediction.limitations} responsibleUse={prediction.responsible_use} />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88, gap: spacing.lg },
  intro: { marginTop: spacing.xl, gap: spacing.sm },
  description: { color: colors.secondaryText, lineHeight: 23, maxWidth: 380 },
  modelLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  modelBadge: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.accentBackground },
  modelBadgeText: { color: colors.primaryAccent, fontFamily: typography.family.bodySemibold, fontSize: 12 },
  taskText: { color: colors.mutedText, fontSize: 12 },
  summaryCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, borderWidth: 1 },
  summaryPositive: { backgroundColor: colors.successBackground, borderColor: colors.success },
  summaryNeutral: { backgroundColor: colors.surface, borderColor: colors.border },
  summaryIcon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  summaryCopy: { flex: 1, gap: spacing.xs },
  summaryDescription: { color: colors.secondaryText, lineHeight: 20 },
  card: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.lg },
  sectionHeading: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  headingIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.accentBackground },
  headingCopy: { flex: 1, gap: spacing.xxs },
  sectionDescription: { color: colors.secondaryText, lineHeight: 20 },
  scoreList: { gap: spacing.md },
  actionStack: { gap: spacing.sm },
  runAgain: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs },
  runAgainLabel: { color: colors.primaryAccent, fontFamily: typography.family.bodySemibold, fontSize: 14 },
  pressed: { opacity: 0.68 },
});
