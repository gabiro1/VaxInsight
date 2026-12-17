import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FactCheckSources } from "../components/FactCheckSources";
import { approvedReply, privateCopy } from "../utils/privateFactCheck";
import { GuestCaseConversation } from "../components/GuestCaseConversation";
import { GuestAlertSettings } from "../components/GuestAlertSettings";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { InputField } from "../components/InputField";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { FullScreenLoader } from "../components/StateView";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { formatDate, workflowError } from "../utils/errors";
import { getShadows, layout, radii, spacing } from "../theme/tokens";

function statusLabel(status, t) {
  return {
    submitted: t.trackingSubmitted,
    pending_review: t.trackingPendingReview,
    pending: t.pendingReview,
    in_review: t.inReview,
    reviewed: t.reviewed,
    requires_escalation: t.requiresEscalation,
    response_available: t.trackingResponseAvailable,
  }[status] || status || t.trackingPendingReview;
}

export function TrackNarrativeScreen({ navigation, route }) {
  const { user } = useAuth();
  return <TrackingScreen key={JSON.stringify([user?.id, route?.params?.narrativeId, route?.params?.reference])} navigation={navigation} route={route} />;
}

function TrackingScreen({ navigation, route }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const narrativeId = route?.params?.narrativeId;
  const [reference, setReference] = useState(route?.params?.reference || "");
  const [trackingCode, setTrackingCode] = useState(route?.params?.trackingCode || "");
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(Boolean(narrativeId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const loadOwnedTracking = useCallback(async () => {
    if (!narrativeId) return;
    setLoading(true);
    setTracking(null);
    setError("");
    try {
      const result = await authenticatedRequest((token) =>
        api.getNarrativeTracking(token, narrativeId),
      );
      setTracking(result);
      setReference(result?.reference || "");
    } catch (requestError) {
      setError(workflowError(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, narrativeId, t]);

  useEffect(() => {
    loadOwnedTracking();
  }, [loadOwnedTracking]);

  const submit = async () => {
    if (!reference.trim() || !trackingCode.trim()) {
      setError(t.trackingInvalid);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      setTracking(await api.trackNarrative({
        reference: reference.trim(),
        tracking_code: trackingCode.trim(),
      }));
    } catch (requestError) {
      setError(requestError?.status === 404 ? t.trackingInvalid : workflowError(requestError, t));
    } finally {
      setSubmitting(false);
    }
  };

  const copy = async (value, kind) => {
    if (!value) return;
    await Clipboard.setStringAsync(value);
    setCopied(kind);
    setTimeout(() => setCopied(""), 1800);
  };

  if (loading) return <FullScreenLoader label={t.loading} />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
         <ScreenHeader navigation={navigation} title={t.trackNarrativeTitle} />
        {!tracking && narrativeId ? <View style={styles.form}>
          {error && <InlineNotice message={error} />}
          <SecondaryButton label={t.retry} onPress={loadOwnedTracking} />
        </View> : !tracking ? (
          <>
            <View style={styles.intro}>
              <AppText accessibilityRole="header" variant="title">{t.trackNarrativeTitle}</AppText>
              <AppText style={styles.description}>{t.trackNarrativeDescription}</AppText>
            </View>
            <View style={styles.form}>
              {error ? <InlineNotice message={error} /> : null}
              <InputField
                autoCapitalize="characters"
                autoCorrect={false}
                label={t.narrativeReference}
                onChangeText={setReference}
                placeholder="VAX-2026-000000"
                value={reference}
              />
              <InputField
                autoCapitalize="none"
                autoCorrect={false}
                label={t.trackingCode}
                onChangeText={setTrackingCode}
                placeholder={t.trackingCode}
                secureTextEntry
                value={trackingCode}
              />
              <PrimaryButton icon={<Ionicons color={colors.primaryButtonText} name="search" size={18} />} label={t.trackNarrativeAction} loading={submitting} onPress={submit} />
            </View>
          </>
        ) : (
          <>
          <TrackingResult
            reply={user && narrativeId ? approvedReply(tracking) : null}
            copied={copied}
            language={language}
            navigation={navigation}
            onCopy={copy}
            styles={styles}
            t={t}
            tracking={tracking}
          />
          {!narrativeId && tracking.is_guest && <GuestAlertSettings kind="narrative"
            reference={reference.trim()} trackingCode={trackingCode.trim()} />}
          {!narrativeId && tracking.is_guest && <GuestCaseConversation credentials={{
            reference: reference.trim(), tracking_code: trackingCode.trim()
          }} />}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TrackingResult({ reply, copied, language, navigation, onCopy, styles, t, tracking }) {
  return (
    <View style={styles.result}>
      <View style={styles.intro}>
        <AppText accessibilityRole="header" variant="title">{t.trackingDetails}</AppText>
        <View style={styles.statusRow}>
          <StatusPill label={statusLabel(tracking.current_status, t)} tone={tracking.current_status === "response_available" ? "success" : "accent"} />
          <AppText style={styles.meta}>{tracking.reference}</AppText>
        </View>
      </View>
      <View style={styles.card}>
        <AppText variant="section">{t.trackingOverview}</AppText>
        <AppText style={styles.content}>{tracking.content}</AppText>
        <View style={styles.metadata}>
          <AppText style={styles.meta}>{t.submittedAt}: {formatDate(tracking.submitted_at, language)}</AppText>
          <AppText style={styles.meta}>{t.updatedAt}: {formatDate(tracking.updated_at, language)}</AppText>
        </View>
      </View>
      <View style={styles.card}>
        <AppText variant="section">{t.trackingTimeline}</AppText>
        {tracking.events?.map((event) => (
          <View key={`${event.status}-${event.occurred_at}`} style={styles.timelineRow}>
            <View style={styles.timelineDot} />
            <View style={styles.timelineCopy}>
              <AppText style={styles.timelineStatus}>{statusLabel(event.status, t)}</AppText>
              <AppText style={styles.meta}>{formatDate(event.occurred_at, language)}</AppText>
            </View>
          </View>
        ))}
      </View>
      {reply && <View style={styles.card}>
        <AppText variant="section">{privateCopy(language).approvedTitle}</AppText>
        <AppText>{reply.response}</AppText>
        {reply.resolved && <AppText>{privateCopy(language).resolved}</AppText>}
        <FactCheckSources sources={reply.sources} />
      </View>}
      <View style={styles.responseCard}>
        <AppText variant="section">{t.trackingResponse}</AppText>
        <AppText style={styles.content}>{tracking.reviewer_response || t.trackingResponsePending}</AppText>
        {!tracking.reviewer_response ? <AppText style={styles.meta}>{t.trackingResponsePendingDescription}</AppText> : null}
        {tracking.response_date ? <AppText style={styles.meta}>{formatDate(tracking.response_date, language)}</AppText> : null}
      </View>
      {tracking.evidence?.length ? (
        <View style={styles.card}>
          <AppText variant="section">{t.trackingSources}</AppText>
          {tracking.evidence.map((source) => (
            <View key={source.id} style={styles.source}>
              <AppText style={styles.timelineStatus}>{source.source_title}</AppText>
              <AppText style={styles.meta}>{source.publisher}</AppText>
              <AppText style={styles.meta}>{source.relevance}</AppText>
            </View>
          ))}
        </View>
      ) : null}
      {!tracking.is_guest ? (
        <AppText style={styles.ownerHint}>{t.myNarratives}</AppText>
      ) : null}
      {errorlessCopyButton(tracking.reference, copied, onCopy, t.copyReference, t.narrativeReferenceCopied, styles)}
      <SecondaryButton label={t.trackAnotherNarrative} onPress={() => navigation.replace("TrackNarrative")} />
    </View>
  );
}

function errorlessCopyButton(value, copied, onCopy, label, copiedLabel, styles) {
  return (
    <SecondaryButton
      label={copied === value ? copiedLabel : label}
      onPress={() => onCopy(value, value)}
    />
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88, gap: spacing.lg },
  intro: { marginTop: spacing.xl, gap: spacing.sm },
  description: { marginTop: spacing.sm, maxWidth: 380 },
  form: { gap: spacing.lg, marginTop: spacing.xxl },
  result: { gap: spacing.lg },
  statusRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  card: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, gap: spacing.md, ...getShadows(colors).card },
  responseCard: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.accentBackground, borderWidth: 1, borderColor: colors.primaryAccent, gap: spacing.md },
  content: { color: colors.primaryText, fontSize: 16, lineHeight: 25 },
  metadata: { gap: spacing.xs, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  meta: { color: colors.mutedText, fontSize: 12, lineHeight: 18 },
  timelineRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  timelineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: colors.primaryAccent },
  timelineCopy: { flex: 1, gap: 2 },
  timelineStatus: { color: colors.primaryText, fontFamily: "SpaceGrotesk_600SemiBold" },
  source: { paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: 2 },
  ownerHint: { color: colors.mutedText, textAlign: "center" },
});
