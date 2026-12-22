import { AnswerReview, reviewLabels } from "./AnswerReview";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { InvalidRouteState } from "../components/InvalidRouteState";
import { MultilineField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import { PrimaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { getErrorMessage } from "../utils/errors";

import { hideSourceReferences } from "../utils/assistantSections";
import { AssistantSections } from "./AssistantSections";

export function QuestionReviewDetailScreen({ navigation, route }) {
  const { language, t } = useLanguage();
  const labels = reviewLabels[language] || reviewLabels.en;
  const { authenticatedRequest } = useAuth();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const questionId = route?.params?.questionId;
  const [detail, setDetail] = useState(null);
  const [response, setResponse] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await authenticatedRequest((token) =>
        api.getQuestionForReview(token, questionId),
      );
      setDetail(result);
      setReviewNotes("");
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, questionId, t]);

  useEffect(() => {
    load();
  }, [load]);

  const saveNote = async () => {
    if (!reviewNotes.trim() || publishing) return;
    setPublishing(true);
    setError("");
    try {
      const entry = await authenticatedRequest(token =>
        api.addAnswerNote(token, questionId, detail.latest_analysis.id, reviewNotes.trim()));
      setDetail(prev => ({ ...prev, reviewed_at: entry.created_at,
        answer_notes: [...(prev.answer_notes || []), entry] }));
      setReviewNotes("");
    } catch (err) {
      setError(getErrorMessage(err, t));
    } finally { setPublishing(false); }
  };

  const publish = async () => {
    if (!response.trim()) {
      setError(t.responseRequired);
      return;
    }
    setError("");
    setPublishing(true);
    try {
      await authenticatedRequest((token) =>
        api.publishProfessionalResponse(token, questionId, {
          response: response.trim(),

        }),
      );
      navigation.replace("QuestionReviewQueue");
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setPublishing(false);
    }
  };

  if (!questionId) return <InvalidRouteState navigation={navigation} title={t.aiReviewDetails} />;
  if (loading) return <FullScreenLoader label={t.loading} />;

  if (error && !detail) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ErrorState
          actionLabel={t.retry}
          description={error}
          onRetry={load}
          title={t.genericError}
        />
        <View style={styles.backRow}>
          <TextButton label={t.back} onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

  const analysis = detail?.latest_analysis;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.aiReviewDetails} />
          <View style={styles.intro}>
            <AppText style={styles.description}>{t.aiReviewQueueIntro}</AppText>
          </View>
          {error ? <InlineNotice message={error} /> : null}
          <View style={styles.questionCard}>
            <View style={styles.cardHeading}>
              <Ionicons color={colors.orange} name="help-circle-outline" size={22} />
              <AppText variant="card">{t.questionContent}</AppText>
            </View>
            <AppText style={styles.question}>{detail.question.content}</AppText>
          </View>
          <View style={styles.analysisCard}>
            <AppText variant="card">{t.aiAnalysis}</AppText>
            {analysis?.status === "ready" ? (
              <>
                <AssistantSections style={styles.answer} answer={analysis.answer} />
                {analysis.explanation ? (
                  <AppText style={styles.body}>{hideSourceReferences(analysis.explanation)}</AppText>
                ) : null}
              </>
            ) : (
              <AppText style={styles.body}>{t.aiUnavailableDescription}</AppText>
            )}
          </View>
          {analysis?.status === "ready" && <View style={styles.notesCard}>
            <AnswerReview detail={detail} expert/>
            <AppText style={styles.notesDescription}>{labels[4]}</AppText>
            <MultilineField
              label={labels[6]}
              onChangeText={setReviewNotes}
              placeholder={labels[6]}
              value={reviewNotes}
              maxLength={10000}
            />
            <PrimaryButton label={labels[3]} loading={publishing} disabled={!reviewNotes.trim()} onPress={saveNote}/>
          </View>}
          <View style={styles.formCard}>
            <AppText variant="section">{labels[7]}</AppText>
            <MultilineField
              label={t.professionalResponse}
              onChangeText={setResponse}
              placeholder={t.professionalResponsePlaceholder}
              value={response}
            />
            <PrimaryButton
              label={t.publishResponse}
              loading={publishing}
              onPress={publish}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  flex: { flex: 1 },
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
  questionCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  cardHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  question: { color: colors.ink, fontSize: 17, lineHeight: 27 },
  analysisCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.ink,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  answer: { color: colors.white, fontSize: 16, lineHeight: 25 },
  body: { color: "rgba(255,255,255,0.78)", lineHeight: 23 },
  formCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  notesCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  notesDescription: { color: colors.muted, lineHeight: 23 },
  backRow: { alignItems: "center", paddingBottom: spacing.xl },
});
