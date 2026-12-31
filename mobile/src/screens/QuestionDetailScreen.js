import { useChatConsent } from "../context/ChatConsentContext";
import { RevealScreen } from "../components/FeedbackMotion";
import { AnswerReview, reviewLabels } from "./AnswerReview";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import { FactCheckSources } from "../components/FactCheckSources";
import { answerLabels, citationUrl } from "../utils/privateQuestionAnswer";
import { humanCopy } from "../utils/humanQuestions";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing, typography } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { LanguageSelector } from "../components/LanguageSelector";
import { SecondaryButton, TextButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { formatDate, workflowError, questionStatusLabel } from "../utils/errors";
import { ScreenHeader } from "../components/ScreenPrimitives";

import { AssistantSections } from "./AssistantSections";
import { hideSourceReferences } from "../utils/assistantSections";

export function QuestionDetailScreen({ navigation, route }) {
  const { language, t } = useLanguage();
  const { authenticatedRequest, user } = useAuth();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const questionId = route?.params?.questionId;
  const initialDetail = route?.params?.detail;
  const guest = Boolean(route?.params?.guest || !user);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const { externalAI } = useChatConsent();
  const [requestingAnalysis, setRequestingAnalysis] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (initialDetail && guest) {
        setDetail(initialDetail);
      } else {
        const result = guest
          ? await api.getPublicQuestion(questionId)
          : await authenticatedRequest((token) => api.getQuestion(token, questionId));
        setDetail(result);
      }
    } catch (requestError) {
      setError(workflowError(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, guest, initialDetail, questionId, t]);

  useEffect(() => {
    load();
  }, [load]);

  const requestAnalysis = async () => {
    if (requestingAnalysis) return;
    setRequestingAnalysis(true);
    setError("");
    try {
      const analysis = await authenticatedRequest((token) =>
        api.requestQuestionAnalysis(token, questionId, externalAI),
      );
      setDetail((current) =>
        current ? { ...current, latest_analysis: analysis } : current,
      );
    } catch (requestError) {
      setError(workflowError(requestError, t));
    } finally {
      setRequestingAnalysis(false);
    }
  };

  if (loading) return <FullScreenLoader variant="detail" label={t.loading} />;

  if (error || !detail) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ErrorState
          actionLabel={t.retry}
          description={error || t.notFound}
          onRetry={load}
          title={t.genericError}
        />
        <View style={styles.backRow}>
          <TextButton label={t.back} onPress={() => navigation.goBack()} />
        </View>
      </RevealScreen>
    );
  }

  const { question, latest_analysis: analysis, latest_professional_response: response } = detail;
  const visibleAnalysis = guest ? null : analysis;
  const analysisUnavailable = !visibleAnalysis || visibleAnalysis?.status === "unavailable";
  const analysisFailed = visibleAnalysis?.status === "failed";
  const analysisReady = visibleAnalysis?.status === "ready";

  return (
    <RevealScreen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.questionDetails} />

        <View style={styles.intro}>
          <StatusPill label={detail.reviewed_at ? (reviewLabels[language] || reviewLabels.en)[0] : questionStatusLabel(question.status, t)} tone={detail.reviewed_at || question.status === "responded" ? "success" : "accent"} />
        </View>

        {error ? <InlineNotice message={error} /> : null}

        <View style={styles.questionCard}>
          <View style={styles.cardHeading}>
            <Ionicons color={colors.secondaryText} name="help-circle-outline" size={22} />
            <AppText variant="card">{t.questionContent}</AppText>
          </View>
          <AppText style={styles.questionText}>{question.content}</AppText>
          <AppText style={styles.meta}>
            {formatDate(question.created_at, language)}
          </AppText>
        </View>

        {guest && detail.review_receipt ? <AnswerReview detail={detail}/> : null}
        {!guest && question.mode === "private_human" && <AppText>{humanCopy(language).audience}</AppText>}
        {!guest && question.mode !== "private_human" && (visibleAnalysis || user) ? (
          <>
            <View style={styles.sectionHeader}>
              <AppText variant="section">{t.aiAnalysis}</AppText>
              <AppText style={styles.privateLabel}>{t.aiGenerated}</AppText>
            </View>
            <View style={styles.analysisCard}>
              {analysisReady ? (
                <>
                  <AppText variant="card">{t.aiAnswer}</AppText>
                  <AssistantSections style={styles.answer} answer={visibleAnalysis.answer} />
                  <AnswerReview key={visibleAnalysis.id} detail={detail}/>
                  {visibleAnalysis.category ? (
                    <AppText style={styles.meta}>
                      {t.aiCategory}: {visibleAnalysis.category}
                    </AppText>
                  ) : null}
                  {visibleAnalysis.explanation ? (
                    <View style={styles.explanation}>
                      <AppText style={styles.label}>{t.aiExplanation}</AppText>
                      <AppText style={styles.body}>{hideSourceReferences(visibleAnalysis.explanation)}</AppText>
                    </View>
                  ) : null}
                  {visibleAnalysis.limitations ? (
                    <AppText style={styles.limitations}>
                      {t.aiLimitations}: {hideSourceReferences(visibleAnalysis.limitations)}
                    </AppText>
                  ) : null}
                </>
              ) : (
                <>
                  <AppText variant="card">
                    {analysisUnavailable
                      ? t.aiUnavailableTitle
                      : analysisFailed
                        ? t.aiFailedTitle
                        : t.loading}
                  </AppText>
                  <AppText style={styles.body}>
                    {analysisUnavailable
                      ? t.aiUnavailableDescription
                      : analysisFailed
                        ? t.aiFailedDescription
                        : t.aiUnavailableDescription}
                  </AppText>
                  {user ? (
                    <SecondaryButton
                      label={t.requestAnalysis}
                      loading={requestingAnalysis}
                      onPress={requestAnalysis}
                    />
                  ) : null}
                </>
              )}
            </View>
          </>
        ) : null}

        <View style={styles.sectionHeader}>
          <AppText variant="section">{t.professionalAnswer}</AppText>
        </View>
        <View style={styles.professionalCard}>
          {guest && detail.review_receipt ? <AnswerReview detail={detail}/> : null}
        {!guest && question.mode === "private_human" ? <>
            <AppText>{detail.private_answer || humanCopy(language).pending}</AppText>
            {detail.private_answer && detail.expert_supplied_citations?.length > 0 && <>
              <AppText variant="card">{answerLabels(language).references}</AppText>
              <FactCheckSources sources={detail.expert_supplied_citations} validateUrl={citationUrl}
                onLinkError={() => setError(t.workflowUnavailable)} />
            </>}
          </> : response ? (
            <>
              <View style={styles.answerHeading}>
                <Ionicons color={colors.success} name="person-circle-outline" size={23} />
                <AppText variant="card">{t.professionalAnswer}</AppText>
              </View>
              <AppText style={styles.answer}>{response.response}</AppText>
              <AppText style={styles.meta}>
                {formatDate(response.created_at, language)}
              </AppText>
            </>
          ) : (
            <>
              <AppText variant="card">{t.professionalAnswerPending}</AppText>
              <AppText style={styles.body}>{t.professionalAnswerDescription}</AppText>
            </>
          )}
        </View>
        {question.mode === "legacy" && detail.review_notes?.length ? (
          <View style={styles.askerNoteCard}>
            <AppText variant="card">{t.expertNoteToAsker}</AppText>
            {detail.review_notes.map((item) => (
              <AppText key={item.id} style={styles.body}>{item.note}</AppText>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </RevealScreen>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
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
  questionCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  cardHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  questionText: { color: colors.ink, fontSize: 17, lineHeight: 27 },
  meta: { color: colors.muted, fontSize: 12 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  privateLabel: { color: colors.secondaryText, fontSize: 12, fontFamily: typography.family.bodySemibold },
  analysisCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  professionalCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  askerNoteCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceSecondary,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
  answerHeading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  answer: { color: colors.ink, fontSize: 16, lineHeight: 25 },
  explanation: { gap: spacing.xs, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  label: { color: colors.ink, fontFamily: typography.family.bodySemibold, fontSize: 13 },
  body: { color: colors.inkSecondary, lineHeight: 23 },
  limitations: { color: colors.warning, fontSize: 12, lineHeight: 18 },
  backRow: { alignItems: "center", paddingBottom: spacing.xl },
});
