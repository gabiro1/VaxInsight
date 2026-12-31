import { RevealScreen } from "../components/FeedbackMotion";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import {
  AnalysisActionCard,
  AnalysisHeader,
  LimitationsCard,
} from "../components/AnalysisComponents";
import { AppText } from "../components/AppText";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getErrorMessage } from "../utils/errors";
import { layout, radii, spacing, typography } from "../theme/tokens";

const ANALYSIS_ROLES = new Set(["chw", "reviewer"]);

export function AnalysisAboutScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const canUseAnalysis = ANALYSIS_ROLES.has(user?.role);
  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(canUseAnalysis);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!canUseAnalysis) return;
    setLoading(true);
    setError("");
    try {
      setModel(
        await authenticatedRequest((token) => api.getAnalysisModel(token)),
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, canUseAnalysis, t]);

  useEffect(() => {
    load();
  }, [load]);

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

  if (loading && !model)
    return <FullScreenLoader variant="detail" label={t.loading} />;

  if (error && !model) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <AnalysisHeader navigation={navigation} />
          <ErrorState
            actionLabel={t.retry}
            description={error}
            onRetry={load}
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
        showsVerticalScrollIndicator={false}
      >
        <AnalysisHeader navigation={navigation} />
        <View style={styles.intro}>
          <AppText accessibilityRole="header" variant="title">
            {t.analysisAbout}
          </AppText>
          <AppText style={styles.description}>{t.analysisAboutIntro}</AppText>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <Ionicons
              color={colors.secondaryText}
              name="compass-outline"
              size={22}
            />
            <AppText variant="card">{t.analysisPurpose}</AppText>
          </View>
          <AppText style={styles.body}>{t.analysisPurposeDescription}</AppText>
          <View style={styles.ruleRow}>
            <Ionicons
              color={colors.success}
              name="checkmark-circle-outline"
              size={19}
            />
            <AppText style={styles.ruleText}>
              {t.analysisAssociationRule}
            </AppText>
          </View>
          <View style={styles.ruleRow}>
            <Ionicons
              color={colors.success}
              name="checkmark-circle-outline"
              size={19}
            />
            <AppText style={styles.ruleText}>
              {t.analysisHumanReviewRule}
            </AppText>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <Ionicons
              color={colors.secondaryText}
              name="hardware-chip-outline"
              size={22}
            />
            <AppText variant="card">{t.analysisModelContext}</AppText>
          </View>
          <InfoRow
            label={t.analysisModelVersion}
            value={model?.model_version}
          />
          <InfoRow
            label={t.analysisSelectedModel}
            value={model?.selected_model}
          />
          <InfoRow label={t.analysisTask} value={model?.task} />
          <InfoRow
            label={t.analysisExplanationMethod}
            value={model?.explanation_method}
          />
        </View>

        <AnalysisActionCard
          actionLabel={t.analysisStart}
          description={t.analysisPredictionIntro}
          icon="analytics-outline"
          onPress={() => navigation.navigate("AnalysisPrediction")}
          title={t.analysisPrediction}
        />

        <LimitationsCard
          limitations={model?.limitations}
          responsibleUse={model?.responsible_use}
        />
      </ScrollView>
    </RevealScreen>
  );
}

function InfoRow({ label, value }) {
  const { colors } = useTheme();
  return (
    <View style={stylesInfo.row}>
      <AppText style={[stylesInfo.label, { color: colors.mutedText }]}>
        {label}
      </AppText>
      <AppText style={[stylesInfo.value, { color: colors.primaryText }]}>
        {value || "-"}
      </AppText>
    </View>
  );
}

const stylesInfo = StyleSheet.create({
  row: {
    gap: 3,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(128, 118, 105, 0.18)",
  },
  label: { fontSize: 12 },
  value: { fontFamily: typography.family.bodySemibold, lineHeight: 20 },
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
    card: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.md,
    },
    cardHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    body: { color: colors.secondaryText, lineHeight: 23 },
    ruleRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
    },
    ruleText: { flex: 1, color: colors.primaryText, lineHeight: 21 },
  });
