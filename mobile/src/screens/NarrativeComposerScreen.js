import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useCallback, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { privateCopy } from "../utils/privateFactCheck";
import { hasGuestReceipt, guestSubmitError } from "../utils/guestReceipt.cjs";
import { api } from "../api/client";
import { workflowError } from "../utils/errors";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout, spacing } from "../theme/tokens";
import { translations } from "../i18n/translations";
import { ChoiceChip } from "../components/AdminComponents";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { InputField, MultilineField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import { FullScreenLoader } from "../components/StateView";
import { PrimaryButton, SecondaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function NarrativeComposerScreen({ navigation, route }) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const narrativeId = route?.params?.narrativeId;
  const editing = Boolean(narrativeId);
  const [content, setContent] = useState("");
  const [narrativeLanguage, setNarrativeLanguage] = useState(language === "rw" ? "rw" : "en");
  const [topic, setTopic] = useState("");
  const [sourceContext, setSourceContext] = useState("");
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [submittedNarrative, setSubmittedNarrative] = useState(null);
  const [copied, setCopied] = useState("");

  const loadNarrative = useCallback(async () => {
    if (!narrativeId) return;
    setLoading(true);
    try {
      const narrative = await authenticatedRequest((token) => api.getNarrative(token, narrativeId));
      setContent(narrative?.content || "");
      setNarrativeLanguage(narrative?.language || (language === "rw" ? "rw" : "en"));
      setTopic(narrative?.topic || "");
      setSourceContext(narrative?.source_context || "");
    } catch (requestError) {
      setError(workflowError(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, language, narrativeId, t]);

  useEffect(() => {
    loadNarrative();
  }, [loadNarrative]);

  const submit = async () => {
    const trimmed = content.trim();
    if (!trimmed) {
      setError(t.narrativeEmpty);
      return;
    }
    if (trimmed.length > 10000) {
      setError(t.narrativeTooLong);
      return;
    }
    setError("");
    setSaving(true);
    try {
      const request = user
        ? authenticatedRequest
        : (operation) => operation(undefined);
      const narrative = await request((token) =>
        editing
          ? api.updateNarrative(token, narrativeId, {
            content: trimmed,
            language: narrativeLanguage,
            topic: topic.trim() || null,
            source_context: sourceContext.trim() || null,
          })
          : api.createNarrative(token, {
            content: trimmed,
            language: narrativeLanguage,
            topic: topic.trim() || null,
            source_context: sourceContext.trim() || null,
          }),
      );
      if (!user && !editing) {
        if (hasGuestReceipt(narrative)) setSubmittedNarrative(narrative);
        else setError(guestSubmitError(null, language));
      } else {
        navigation.replace("NarrativeDetail", { narrativeId: narrative.id });
      }
    } catch (requestError) {
      setError(user || editing ? workflowError(requestError, t) : guestSubmitError(requestError, language));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <FullScreenLoader label={t.loading} />;

  if (submittedNarrative) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.successScroll} showsVerticalScrollIndicator={false}>
          <ScreenHeader
            navigation={navigation}
            onBack={() => navigation.navigate("Home")}
            right={<LanguageSelector />}
            title={t.narrativeSubmittedTitle}
          />
          <View style={styles.successCard}>
            <View style={styles.successIcon}>
              <Ionicons color={colors.success} name="checkmark" size={30} />
            </View>
            <AppText style={styles.description}>{t.narrativeSubmittedDescription}</AppText>
            <View style={styles.trackingCard}>
              <AppText variant="section">{t.trackingDetails}</AppText>
              <AppText style={styles.trackingValue}>{submittedNarrative.reference}</AppText>
              <SecondaryButton
                label={copied === "reference" ? t.copied : t.copyReference}
                onPress={async () => {
                  await Clipboard.setStringAsync(submittedNarrative.reference);
                  setCopied("reference");
                }}
              />
              <AppText style={styles.trackingValue}>{submittedNarrative.tracking_code}</AppText>
              <SecondaryButton
                label={copied === "code" ? t.copied : t.copyTrackingCode}
                onPress={async () => {
                  await Clipboard.setStringAsync(submittedNarrative.tracking_code);
                  setCopied("code");
                }}
              />
            </View>
            <PrimaryButton
              label={t.trackNarrativeAction}
              onPress={() => navigation.replace("TrackNarrative", {
                reference: submittedNarrative.reference,
                trackingCode: submittedNarrative.tracking_code,
              })}
            />
            <PrimaryButton label={t.home} onPress={() => navigation.navigate("Home")} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <ScreenHeader
            navigation={navigation}
            right={<LanguageSelector />}
            title={editing ? t.editNarrative : t.narrativeTitle}
          />
          <View style={styles.intro}>
            <AppText style={styles.description}>{t.narrativeIntro}</AppText>
            {user && <AppText>{privateCopy(language).report}</AppText>}
          </View>
          <View style={styles.form}>
            <InputField
              label={t.vaccineCategory}
              maxLength={255}
              onChangeText={setTopic}
              placeholder={t.vaccineCategory}
              value={topic}
            />
            <AppText variant="section">{t.narrativeLanguage}</AppText>
            <View style={styles.languageChoices}>
              <ChoiceChip
                label={translations.rw.languageName}
                onPress={() => setNarrativeLanguage("rw")}
                selected={narrativeLanguage === "rw"}
              />
              <ChoiceChip
                label={translations.en.languageName}
                onPress={() => setNarrativeLanguage("en")}
                selected={narrativeLanguage === "en"}
              />
            </View>
            <InputField
              label={t.sourceContext}
              maxLength={100}
              onChangeText={setSourceContext}
              placeholder={t.sourceContext}
              value={sourceContext}
            />
            <MultilineField
              label={t.narrativeContent}
              maxLength={10000}
              onChangeText={setContent}
              placeholder={t.narrativeContentPlaceholder}
              value={content}
            />
            <AppText style={styles.counter}>{content.length.toLocaleString()} / 10,000</AppText>
            {user?.role === "administrator" && !editing ? (
              <SecondaryButton
                label={t.importNarratives}
                onPress={() => navigation.navigate("AdminNarrativeImport")}
              />
            ) : null}
            {error ? <InlineNotice message={error} /> : null}
            <PrimaryButton icon={<Ionicons color={colors.primaryButtonText} name="arrow-forward" size={18} />} label={editing ? t.updateNarrative : t.submitNarrative} loading={saving} onPress={submit} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88 },
  successScroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  intro: { marginTop: spacing.xl },
  description: { marginTop: spacing.sm, maxWidth: 370 },
  form: { gap: spacing.md, marginTop: spacing.xxl },
  languageChoices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  counter: { alignSelf: "flex-end", marginTop: -spacing.xs, fontSize: 12 },
  successCard: { flex: 1, justifyContent: "center", gap: spacing.lg },
  successIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: colors.successBackground },
  trackingCard: { padding: spacing.lg, borderRadius: 20, backgroundColor: colors.surface, gap: spacing.sm },
  trackingValue: { color: colors.ink, fontFamily: "SpaceGrotesk_600SemiBold", fontSize: 15 },
});
