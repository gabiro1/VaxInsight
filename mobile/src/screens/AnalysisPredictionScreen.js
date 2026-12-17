import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { AnalysisHeader } from "../components/AnalysisComponents";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { MultilineField } from "../components/InputField";
import { PrimaryButton } from "../components/PrimaryButton";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getErrorMessage } from "../utils/errors";
import { layout, radii, spacing, typography } from "../theme/tokens";

const MAX_TEXT_LENGTH = 5000;
const ANALYSIS_ROLES = new Set(["chw", "reviewer"]);

export function AnalysisPredictionScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const canUseAnalysis = ANALYSIS_ROLES.has(user?.role);

  const submit = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError(t.analysisInputRequired);
      return;
    }
    if (trimmed.length > MAX_TEXT_LENGTH) {
      setError(t.analysisInputTooLong);
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const prediction = await authenticatedRequest((token) =>
        api.predictAnalysis(token, { text: trimmed }),
      );
      navigation.navigate("AnalysisResults", { prediction, text: trimmed });
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AnalysisHeader navigation={navigation} />
          <View style={styles.intro}>
            <View style={styles.eyebrowRow}>
              <Ionicons color={colors.primaryAccent} name="sparkles-outline" size={18} />
              <AppText style={styles.eyebrow}>{t.analysisWorkspace}</AppText>
            </View>
            <AppText accessibilityRole="header" variant="title">{t.analysisPrediction}</AppText>
            <AppText style={styles.description}>{t.analysisPredictionIntro}</AppText>
          </View>

          {!canUseAnalysis ? (
            <InlineNotice message={t.analysisNoAccessDescription} />
          ) : null}
          {error ? <InlineNotice message={error} /> : null}

          <View style={styles.formCard}>
            <MultilineField
              editable={canUseAnalysis && !submitting}
              label={t.analysisTextLabel}
              maxLength={MAX_TEXT_LENGTH}
              onChangeText={(value) => {
                setText(value);
                if (error) setError("");
              }}
              placeholder={t.analysisTextPlaceholder}
              value={text}
            />
            <View style={styles.counterRow}>
              <AppText style={styles.helper}>{t.analysisTextHelper}</AppText>
              <AppText style={styles.counter}>{t.analysisCharacterCount.replace("{count}", text.length.toLocaleString())}</AppText>
            </View>
            <PrimaryButton
              disabled={!canUseAnalysis || !text.trim()}
              icon={<Ionicons color={colors.primaryButtonText} name="arrow-forward" size={18} />}
              label={t.analysisStart}
              loading={submitting}
              onPress={submit}
            />
          </View>

          <View style={styles.noticeCard}>
            <View style={styles.noticeHeading}>
              <Ionicons color={colors.information} name="shield-checkmark-outline" size={21} />
              <AppText variant="card">{t.analysisResponsibleTitle}</AppText>
            </View>
            <AppText style={styles.noticeText}>{t.analysisResponsibleDescription}</AppText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.xxl, gap: spacing.lg },
  intro: { marginTop: spacing.xl, gap: spacing.sm },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  eyebrow: { color: colors.primaryAccent, fontFamily: typography.family.bodySemibold, fontSize: 13, letterSpacing: 0.5 },
  description: { color: colors.secondaryText, lineHeight: 23, maxWidth: 380 },
  formCard: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.md },
  counterRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.sm, marginTop: -spacing.xs },
  helper: { flex: 1, color: colors.mutedText, fontSize: 12, lineHeight: 17 },
  counter: { color: colors.mutedText, fontSize: 12 },
  noticeCard: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  noticeHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  noticeText: { color: colors.secondaryText, lineHeight: 22 },
});
