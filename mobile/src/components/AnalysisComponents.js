import { formatScore, isValidScore } from "../utils/analysisScore";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";
import { LanguageSelector } from "./LanguageSelector";
import { TextButton } from "./PrimaryButton";
import { ScreenHeader } from "./ScreenPrimitives";

export function AnalysisHeader({ navigation }) {
  const { t } = useLanguage();

  return <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.analysisWorkspace} />;
}

export function MetricTile({ icon, label, value, description }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metricTile, { backgroundColor: colors.surface, borderColor: colors.border }, getShadows(colors).card]}>
      <View style={[styles.metricIcon, { backgroundColor: colors.accentBackground }]}>
        <Ionicons color={colors.primaryAccent} name={icon} size={20} />
      </View>
      <AppText style={[styles.metricValue, { color: colors.primaryText }]}>{value}</AppText>
      <AppText style={[styles.metricLabel, { color: colors.secondaryText }]}>{label}</AppText>
      {description ? (
        <AppText style={[styles.metricDescription, { color: colors.mutedText }]}>{description}</AppText>
      ) : null}
    </View>
  );
}

export function AnalysisActionCard({ icon, title, description, actionLabel, onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={actionLabel || title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
        getShadows(colors).card,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.actionIcon, { backgroundColor: colors.accentBackground }]}>
        <Ionicons color={colors.primaryAccent} name={icon} size={22} />
      </View>
      <View style={styles.actionCopy}>
        <AppText variant="card">{title}</AppText>
        {description ? <AppText style={[styles.actionDescription, { color: colors.secondaryText }]}>{description}</AppText> : null}
        {actionLabel ? (
          <View style={styles.actionLabelRow}>
            <AppText style={[styles.actionLabel, { color: colors.primaryAccent }]}>{actionLabel}</AppText>
            <Ionicons color={colors.primaryAccent} name="arrow-forward" size={17} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export function ScoreBar({ label, value, predicted }) {
  const { colors } = useTheme();
  const scoreLabel = formatScore(value);
  return (
    <View accessibilityLabel={`${label}, ${scoreLabel}`} style={styles.scoreRow}>
      <View style={styles.scoreHeader}>
        <AppText style={[styles.scoreLabel, { color: colors.primaryText }]}>{label}</AppText>
        <View style={styles.scoreMeta}>
          {predicted ? (
            <View style={[styles.predictedDot, { backgroundColor: colors.success }]} />
          ) : null}
          <AppText style={[styles.scoreValue, { color: predicted ? colors.primaryAccent : colors.secondaryText }]}>
            {scoreLabel}
          </AppText>
        </View>
      </View>
      {isValidScore(value) && (
        <View style={[styles.track, { backgroundColor: colors.surfaceSecondary }]}>
          <View style={[styles.trackFill, { backgroundColor: predicted ? colors.primaryAccent : colors.mutedText, width: `${value * 100}%` }]} />
        </View>
      )}
    </View>
  );
}

export function ContributionRow({ feature, shapValue, direction, tfidfValue }) {
  const { colors } = useTheme();
  const magnitude = Math.min(100, Math.max(8, Math.abs(Number(shapValue || 0)) * 100));
  const isPositive = direction === "increases_model_score";
  const directionColor = isPositive ? colors.primaryAccent : colors.information;
  return (
    <View style={styles.contributionRow}>
      <View style={styles.contributionHeader}>
        <View style={styles.featureCopy}>
          <AppText numberOfLines={1} style={[styles.feature, { color: colors.primaryText }]}>{feature}</AppText>
          <AppText style={[styles.featureMeta, { color: colors.mutedText }]}>
            {isPositive ? "+" : "-"}{Math.abs(Number(shapValue || 0)).toFixed(3)} SHAP
          </AppText>
        </View>
        <Ionicons color={directionColor} name={isPositive ? "trending-up" : "trending-down"} size={20} />
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceSecondary }]}>
        <View style={[styles.trackFill, { backgroundColor: directionColor, width: `${magnitude}%` }]} />
      </View>
      {tfidfValue !== undefined ? (
        <AppText style={[styles.featureMeta, { color: colors.mutedText }]}>
          TF-IDF {Number(tfidfValue).toFixed(3)}
        </AppText>
      ) : null}
    </View>
  );
}

export function LimitationsCard({ limitations = [], responsibleUse }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  return (
    <View style={[styles.limitationsCard, { backgroundColor: colors.warningBackground, borderColor: colors.border }]}>
      <View style={styles.limitationsHeading}>
        <Ionicons color={colors.warning} name="alert-circle-outline" size={21} />
        <AppText variant="card">{t.analysisLimitations}</AppText>
      </View>
      {limitations.map((limitation) => (
        <View key={limitation} style={styles.limitationRow}>
          <View style={[styles.bullet, { backgroundColor: colors.warning }]} />
          <AppText style={[styles.limitationText, { color: colors.primaryText }]}>{limitation}</AppText>
        </View>
      ))}
      {responsibleUse ? (
        <AppText style={[styles.responsibleUse, { color: colors.secondaryText }]}>{responsibleUse}</AppText>
      ) : null}
    </View>
  );
}

export function formatMetricValue(value, key = "") {
  if (typeof value !== "number" || Number.isNaN(value)) return String(value ?? "-");
  if (key.includes("loss")) return value.toFixed(3);
  if (key === "rows" || key.includes("support")) return value.toLocaleString();
  return `${(value * 100).toFixed(1)}%`;
}

export function formatLabel(label) {
  return String(label || "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metricTile: {
    flex: 1,
    minWidth: 140,
    minHeight: 132,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.xxs,
  },
  metricIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  metricValue: {
    fontFamily: typography.family.display,
    fontSize: 25,
    lineHeight: 30,
  },
  metricLabel: { fontFamily: typography.family.bodySemibold, fontSize: 13, lineHeight: 18 },
  metricDescription: { fontSize: 11, lineHeight: 16 },
  actionCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  actionCopy: { flex: 1, gap: spacing.xs },
  actionDescription: { lineHeight: 21 },
  actionLabelRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginTop: spacing.xs },
  actionLabel: { fontFamily: typography.family.bodySemibold, fontSize: 14 },
  pressed: { opacity: 0.82 },
  scoreRow: { gap: spacing.xs },
  scoreHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  scoreLabel: { flex: 1, fontFamily: typography.family.bodySemibold, fontSize: 14 },
  scoreMeta: { flexDirection: "row", alignItems: "center", gap: spacing.xxs },
  predictedDot: { width: 7, height: 7, borderRadius: 4 },
  scoreValue: { fontFamily: typography.family.bodySemibold, fontSize: 13 },
  track: { height: 8, borderRadius: radii.pill, overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: radii.pill },
  contributionRow: { gap: spacing.xxs },
  contributionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  featureCopy: { flex: 1, gap: 2 },
  feature: { fontFamily: typography.family.bodySemibold, fontSize: 14 },
  featureMeta: { fontSize: 11, lineHeight: 16 },
  limitationsCard: { padding: spacing.lg, borderRadius: radii.lg, borderWidth: 1, gap: spacing.sm },
  limitationsHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  limitationRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  bullet: { width: 7, height: 7, borderRadius: 4, marginTop: 8 },
  limitationText: { flex: 1, lineHeight: 21 },
  responsibleUse: { paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: "rgba(127, 92, 28, 0.24)", lineHeight: 21 },
});
