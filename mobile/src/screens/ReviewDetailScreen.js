import { RevealScreen } from "../components/FeedbackMotion";
import { narrativeCardStyle } from "../components/NarrativeCard";
import { Disclosure, ReviewOutcome } from "../components/ReviewOutcome";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { GuestCaseConversation } from "../components/GuestCaseConversation";
import { api } from "../api/client";
import { formatDate, getErrorMessage, outcomeLabel, reviewStatusLabel } from "../utils/errors";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { InputField, MultilineField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import { PrimaryButton, SecondaryButton, TextButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { ScreenHeader } from "../components/ScreenPrimitives";

function blankEvidence() {
  return {
    source_title: "",
    publisher: "",
    url: "",
    publication_date: "",
    accessed_at: new Date().toISOString(),
    relevance: "",
  };
}

export function ReviewDetailScreen({ navigation, route }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const assignmentId = route?.params?.assignmentId;
  const [assignment, setAssignment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState("");
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  const [publicMessage, setPublicMessage] = useState("");
  const [evidence, setEvidence] = useState([blankEvidence()]);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState(null);
  const [confirmation, setConfirmation] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await authenticatedRequest((token) => api.getAssignment(token, assignmentId));
      setAssignment(result);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, assignmentId, t]);

  useEffect(() => {
    load();
  }, [load]);

  const [showEvidence, setShowEvidence] = useState(false);
  const isPublic = ["evidence_supports_claim", "evidence_does_not_support_claim"].includes(outcome);

  function startDraft(previous, edit) {
    setNotice("");
    setError("");
    setShowEvidence(false);
    setDraft({ id: previous.id, edit });
    setOutcome(edit ? previous.outcome : "");
    setNotes(edit ? previous.notes || "" : "");
    setPublicMessage(edit ? previous.public_message || "" : "");
    setEvidence(edit && previous.evidence?.length ? previous.evidence.map(item => ({
      source_title: item.source_title, publisher: item.publisher, url: item.url || "",
      publication_date: item.publication_date || "", accessed_at: item.accessed_at, relevance: item.relevance,
    })) : [blankEvidence()]);
  }

  const updateEvidence = (index, field, value) => {
    setEvidence((current) => current.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [field]: value } : item
    )));
  };

  const submitReview = () => {
    if (!outcome) {
      setError(t.reviewOutcomeRequired);
      return;
    }
    if (
      ["evidence_supports_claim", "evidence_does_not_support_claim"].includes(outcome)
      && !publicMessage.trim()
    ) {
      setError(t.publicMessageRequired);
      return;
    }
    const activeEvidence = evidence.filter((item) =>
      Object.entries(item).some(([key, value]) => key !== "accessed_at" && value.trim()),
    );
    if (activeEvidence.some((item) => !item.source_title.trim() || !item.publisher.trim() || !item.relevance.trim())) {
      setShowEvidence(true);
      setError(t.evidenceRequiredFields);
      return;
    }
    setConfirmation("submit");
  };

  const submitConfirmedReview = async () => {
    const activeEvidence = evidence.filter((item) =>
      Object.entries(item).some(([key, value]) => key !== "accessed_at" && value.trim()),
    );
    setConfirmation(null);
    setError("");
    setNotice("");
    setAction("submit");
    try {
      const saved = await authenticatedRequest((token) =>
        api.submitReview(token, assignmentId, {
          outcome,
          previous_review_id: draft?.id,
          notes: isPublic ? (draft?.edit ? assignment.latest_review.notes : null) : notes.trim() || null,
          public_message: isPublic ? publicMessage.trim() : null,
          evidence: activeEvidence.map((item) => ({
            source_title: item.source_title.trim(),
            publisher: item.publisher.trim(),
            url: item.url.trim() || undefined,
            publication_date: item.publication_date.trim() || undefined,
            accessed_at: item.accessed_at || new Date().toISOString(),
            relevance: item.relevance.trim(),
          })),
        }),
      );
      setOutcome("");
      setNotes("");
      setPublicMessage("");
      setEvidence([blankEvidence()]);
      setDraft(null);
      setShowEvidence(false);
      setAssignment(current => ({ ...current, review_status: "reviewed", latest_review: saved }));
      setNotice(t.reviewSubmitted);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setAction("");
    }
  };

  if (loading) return <FullScreenLoader variant="detail" label={t.loading} />;
  if (error && !assignment) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ErrorState actionLabel={t.retry} description={error} onRetry={load} title={t.genericError} />
        <View style={styles.backRow}><TextButton label={t.back} onPress={() => navigation.goBack()} /></View>
      </RevealScreen>
    );
  }

  const reviewStatus = assignment?.review_status;
  const latest = assignment?.latest_review;
  const canSubmit = reviewStatus === "pending" || reviewStatus === "in_review" || Boolean(draft);
  const labels = ({
    rw: ["Hindura isuzuma", "Isuzuma rishya", "Isuzuma rishya risimbura iryabanje. Iryabanje riguma mu mateka."],
    fr: ["Modifier l’avis", "Nouvel avis", "Le nouvel avis remplace le précédent, qui reste dans l’historique."],
  })[language] || ["Edit review", "New review", "This decision replaces the previous one. Earlier reviews stay in history."];

  return (
    <RevealScreen style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.reviewDetails} />
        <View style={styles.intro}>
          <View style={styles.statusRow}>
            <StatusPill label={reviewStatusLabel(reviewStatus, t)} tone={reviewStatus === "requires_escalation" ? "warning" : reviewStatus === "reviewed" ? "success" : "accent"} />
            <AppText style={styles.meta}>{t.assignedAt}: {formatDate(assignment.assigned_at, language)}</AppText>
          </View>
        </View>
        {error ? <InlineNotice message={error} /> : null}
        {notice ? <InlineNotice message={notice} tone="success" /> : null}
        <View style={styles.narrativeCard}>
          <AppText variant="section">{t.narrativeContent}</AppText>
          <AppText style={styles.narrative}>{assignment.narrative?.content || t.notFound}</AppText>
        </View>

        {latest && !draft && (
          <View style={styles.section}>
            <View style={styles.header}>
              <AppText style={{ flex: 1 }} variant="card">{outcomeLabel(latest.outcome, t)}</AppText>
              {["create-outline", "add-outline"].map((icon, index) => (
                <Pressable key={icon} accessibilityRole="button" accessibilityLabel={labels[index]}
                  disabled={Boolean(action)} onPress={() => startDraft(latest, index === 0)}
                  style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center",
                    justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
                  <Ionicons name={icon} size={index ? 24 : 22} color={colors.secondaryText} />
                </Pressable>
              ))}
            </View>
            {latest.public_message ? <AppText>{latest.public_message}</AppText> : null}
            {latest.notes ? <AppText>{t.reviewNotes}, {latest.notes}</AppText> : null}
          </View>
        )}
        {canSubmit ? (
          <View style={styles.section}>
            {draft && <View style={styles.header}>
              <AppText style={{ flex: 1 }}>{labels[2]}</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel={t.cancel} hitSlop={12}
                disabled={Boolean(action)} onPress={() => { setDraft(null); setError(""); }}>
                <Ionicons name="close" size={22} color={colors.ink} />
              </Pressable>
            </View>}
            <ReviewOutcome value={outcome} onChange={setOutcome} />
            {Boolean(outcome) && (isPublic ? (
              <MultilineField label={t.publicMessage} onChangeText={setPublicMessage} placeholder={t.publicMessagePlaceholder} value={publicMessage} />
            ) : (
              <MultilineField label={t.reviewNotes} onChangeText={setNotes} placeholder={t.reviewNotesPlaceholder} value={notes} />
            ))}
            <Disclosure label={t.evidence} open={showEvidence} onPress={() => setShowEvidence(!showEvidence)} />
            {showEvidence && <>
            {evidence.map((item, index) => (
              <View key={`evidence-${index}`} style={styles.evidenceCard}>
                <InputField label={t.sourceTitle} onChangeText={(value) => updateEvidence(index, "source_title", value)} value={item.source_title} />
                <InputField label={t.publisher} onChangeText={(value) => updateEvidence(index, "publisher", value)} value={item.publisher} />
                <InputField autoCapitalize="none" keyboardType="url" label={t.sourceUrl} onChangeText={(value) => updateEvidence(index, "url", value)} value={item.url} />
                <InputField label={t.publicationDate} onChangeText={(value) => updateEvidence(index, "publication_date", value)} placeholder="YYYY-MM-DD" value={item.publication_date} />
                <InputField label={t.accessedAt} onChangeText={(value) => updateEvidence(index, "accessed_at", value)} value={item.accessed_at} />
                <MultilineField label={t.relevance} onChangeText={(value) => updateEvidence(index, "relevance", value)} placeholder={t.relevancePlaceholder} value={item.relevance} />
                {evidence.length > 1 ? <TextButton label={t.removeEvidence} onPress={() => setEvidence((current) => current.filter((_, itemIndex) => itemIndex !== index))} /> : null}
              </View>
            ))}
            {evidence.length < 20 ? <SecondaryButton label={t.addEvidence} onPress={() => setEvidence((current) => [...current, blankEvidence()])} /> : null}
            </>}
            <PrimaryButton icon={<Ionicons color={colors.primaryButtonText} name="checkmark" size={18} />} label={t.submitReview} loading={action === "submit"} onPress={submitReview} />
          </View>
        ) : null}

        {user?.role === "reviewer" && assignment.reviewer_id === user.id && assignment.narrative?.is_guest && assignment.narrative.followup_available && assignment.status === "active" &&
          <GuestCaseConversation key={assignment.id} assignmentId={assignment.id} />}
        <TextButton label={t.reviewHistory} onPress={() => navigation.navigate("ReviewHistory", { assignmentId })} />
      </ScrollView>
      <ConfirmDialog
        cancelLabel={t.cancel}
        confirmLabel={t.submitReview}
        description={draft ? labels[2] : t.confirmReviewSubmissionDescription}
        onCancel={() => setConfirmation(null)}
        onConfirm={submitConfirmedReview}
        title={t.confirmReviewSubmissionTitle}
        visible={Boolean(confirmation)}
      />
    </RevealScreen>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.xxl, gap: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  intro: { gap: spacing.sm },
  statusRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  meta: { color: colors.muted, fontSize: 12 },
  narrativeCard: narrativeCardStyle(colors, true),
  narrative: { color: colors.ink, fontSize: 17, lineHeight: 27 },
  section: narrativeCardStyle(colors, true),
  description: { marginTop: -spacing.xs },
  evidenceCard: { padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, gap: spacing.md },
  backRow: { alignItems: "center", paddingBottom: spacing.xl },
});
