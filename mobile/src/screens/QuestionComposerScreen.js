import { track } from "../utils/usage";
import { ThinkingIcon } from "../components/RiveFeedback";
import { useChatConsent } from "../context/ChatConsentContext";
import { Reveal } from "../components/FeedbackMotion";
import { Skeleton } from "../components/Skeleton";
import { guestAlertHeaders } from "../utils/guestAlertProfile";
import { SettingsGroup, SettingsRow } from "../components/SettingsGroup";
import { AnswerReview } from "./AnswerReview";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useMotionDisabled } from "../components/Motion";
import Animated, { FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import {
  getShadows,
  layout,
  radii,
  spacing,
  typography,
} from "../theme/tokens";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { LanguageSelector } from "../components/LanguageSelector";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { getErrorMessage } from "../utils/errors";

const SUGGESTIONS = {
  en: [
    {
      text: "What side effects are common after vaccination?",
      keywords: ["side", "effect", "reaction"],
    },
    {
      text: "How do vaccines protect children?",
      keywords: ["child", "protect", "work"],
    },
    {
      text: "Where can I find trusted vaccine information?",
      keywords: ["source", "trusted", "information"],
    },
    {
      text: "Why are vaccines recommended?",
      keywords: ["why", "recommend", "need"],
    },
    {
      text: "What should I do if I miss a vaccine dose?",
      keywords: ["miss", "dose", "late"],
    },
    {
      text: "How can I prepare my child for vaccination?",
      keywords: ["prepare", "child", "before"],
    },
    {
      text: "How do routine vaccines help communities?",
      keywords: ["routine", "community", "protect"],
    },
    {
      text: "When should I ask a health professional about a reaction?",
      keywords: ["health", "professional", "reaction"],
    },
  ],
  rw: [
    {
      text: "Ni izihe ngaruka zisanzwe nyuma yo gukingirwa?",
      keywords: ["ingaruka", "reaction", "side"],
    },
    {
      text: "Inkingo zirinda abana zite?",
      keywords: ["abana", "rinda", "work"],
    },
    {
      text: "Nakura he amakuru yizewe ku nkingo?",
      keywords: ["amakuru", "source", "trusted"],
    },
    {
      text: "Kuki inkingo zisabwa?",
      keywords: ["kuki", "recommended", "need"],
    },
    {
      text: "Nakora iki iyo nakererewe ku rukingo?",
      keywords: ["kera", "rukingo", "dose"],
    },
    {
      text: "Nategura nte umwana mbere yo gukingirwa?",
      keywords: ["tegura", "umwana", "mbere"],
    },
    {
      text: "Inkingo zisanzwe zifasha umuryango gute?",
      keywords: ["zisanzwe", "umuryango", "rinda"],
    },
    {
      text: "Ni ryari nakwibaza inzobere ku ngaruka z'urukingo?",
      keywords: ["inzobere", "ngaruka", "urukingo"],
    },
  ],
};

const CHAT_LABELS = {
  assistant: "VaxInfo AI",
  directAnswer: "Direct answer",
  explanation: "Explanation",
  considerations: "Important considerations",
  sources: "Sources and references",
  suggestions: "Suggested questions",
};

const GREETING_PATTERN =
  /^(hi|hello|hey|hiya|howdy|good morning|good afternoon|good evening|muraho|bite|amakuru)[!.?,\s]*$/i;
const COURTESY_PATTERN =
  /^(thanks|thank you|thank u|you're welcome|you are welcome|how are you|how are you doing|how is your day|what can you do|who are you|what's your name|what is your name|what is VaxInfo|can you help me|help|bye|goodbye|good night)[!.?,\s]*$/i;

function isGreeting(value) {
  return GREETING_PATTERN.test(value.trim());
}

function isCourtesyMessage(value) {
  return COURTESY_PATTERN.test(value.trim().toLowerCase());
}

function getSuggestedQuestions(value, language, offset = 0) {
  const pool = SUGGESTIONS[language] || SUGGESTIONS.en;
  const normalized = value.trim().toLowerCase();
  const matching = pool.filter((item) =>
    item.keywords.some((keyword) => normalized.includes(keyword)),
  );
  const remaining = pool.filter((item) => !matching.includes(item));
  const start = remaining.length ? Math.abs(offset) % remaining.length : 0;
  const rotated = [...remaining.slice(start), ...remaining.slice(0, start)];
  return [...matching, ...rotated].slice(0, 3);
}

function socialAnswer(direct, explanation, considerations, nextStep) {
  return `### Direct Answer\n${direct}\n\n### Explanation\n${explanation}\n\n### What You Should Do\n1. ${nextStep}\n\n### Important Considerations\n${considerations}\n\n### Sources and References\nNo verified source used`;
}

function createConversationalAssistantMessage(question, t) {
  if (isGreeting(question)) {
    return {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      structuredAnswer: socialAnswer(
        t.assistantGreetingAnswer,
        t.assistantGreetingExplanation,
        t.assistantGreetingConsiderations,
        t.questionTitle,
      ),
      directAnswer: t.assistantGreetingAnswer,
      explanation: t.assistantGreetingExplanation,
      considerations: t.assistantGreetingConsiderations,
      sources: [t.assistantGreetingSources],
    };
  }

  if (isCourtesyMessage(question)) {
    return {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      structuredAnswer: socialAnswer(
        t.assistantCourtesyAnswer,
        t.assistantCourtesyExplanation,
        t.assistantCourtesyConsiderations,
        t.questionTitle,
      ),
      directAnswer: t.assistantCourtesyAnswer,
      explanation: t.assistantCourtesyExplanation,
      considerations: t.assistantCourtesyConsiderations,
      sources: [t.assistantCourtesySources],
    };
  }

  return null;
}

import { AssistantSections } from "./AssistantSections";
import {
  assistantSections,
  hideSourceReferences,
} from "../utils/assistantSections";

function createAssistantMessage(detail, t, question) {
  if (
    detail?.latest_analysis?.status === "ready" &&
    assistantSections(detail.latest_analysis.answer)
  ) {
    return {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      structuredAnswer: detail.latest_analysis.answer,
    };
  }
  const conversationalMessage = createConversationalAssistantMessage(
    question,
    t,
  );
  if (conversationalMessage) return conversationalMessage;

  const analysis = detail?.latest_analysis;
  const professionalResponse = detail?.latest_professional_response?.response;

  if (analysis?.status === "ready") {
    return {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      directAnswer: hideSourceReferences(
        analysis.answer || t.aiUnavailableDescription,
      ),
      explanation: hideSourceReferences(
        analysis.explanation || t.aiUnavailableDescription,
      ),
      considerations: hideSourceReferences(
        analysis.limitations || t.professionalAnswerDescription,
      ),
      sources: [],
    };
  }

  return {
    id: `assistant-${Date.now()}`,
    role: "assistant",
    directAnswer: professionalResponse || t.professionalAnswerPending,
    explanation:
      analysis?.status === "failed"
        ? t.aiFailedDescription
        : t.professionalAnswerDescription,
    considerations: analysis?.limitations || t.questionAwaitingReview,
    sources: [analysis?.dataset_version || t.sourceLinkUnavailable],
  };
}

function AssistantBubble({ message, styles, colors, t }) {
  if (message.structuredAnswer)
    return (
      <Reveal style={styles.aiBubble}>
        <AssistantSections
          answer={message.structuredAnswer}
          style={styles.bodyText}
        />
      </Reveal>
    );
  if (message.pending) {
    return (
      <View style={styles.messageRow}>
        <ThinkingIcon><View style={styles.aiAvatar}><Ionicons name="chatbubble-ellipses-outline" size={19} color={colors.secondaryText} /></View></ThinkingIcon>
        <View style={styles.aiBubble}>
          <View style={styles.identityRow}>
            <AppText style={styles.identityLabel}>
              {CHAT_LABELS.assistant}
            </AppText>
          </View>
          <Skeleton label={t.aiThinking} variant="lines" />
        </View>
      </View>
    );
  }

  return (
    <Reveal style={styles.messageRow}>
      <View style={styles.aiAvatar}><Ionicons name="chatbubble-ellipses-outline" size={19} color={colors.secondaryText} /></View>
      <View style={styles.aiBubble}>
        <View style={styles.identityRow}>
          <AppText style={styles.identityLabel}>
            {CHAT_LABELS.assistant}
          </AppText>
        </View>
        <View style={styles.answerSection}>
          <AppText style={styles.sectionLabel}>
            {CHAT_LABELS.directAnswer}
          </AppText>
          <AppText style={styles.answerText}>{message.directAnswer}</AppText>
        </View>
        <View style={styles.answerSection}>
          <AppText style={styles.sectionLabel}>
            {CHAT_LABELS.explanation}
          </AppText>
          <AppText style={styles.bodyText}>{message.explanation}</AppText>
        </View>
        <View style={styles.answerSection}>
          <AppText style={styles.sectionLabel}>
            {CHAT_LABELS.considerations}
          </AppText>
          <AppText style={styles.bodyText}>{message.considerations}</AppText>
        </View>
      </View>
    </Reveal>
  );
}

export function QuestionComposerScreen({ navigation, route }) {
  const { language, t } = useLanguage();
  const { authenticatedRequest, user } = useAuth();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);
  const reduced = useMotionDisabled();
  const [content, setContent] = useState(() => route?.params?.articleTitle ? route.params.articleTitle + " — " : "");
  const [messages, setMessages] = useState([]);
  const { externalAI } = useChatConsent();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [suggestionOffset, setSuggestionOffset] = useState(() =>
    Math.floor(
      Math.random() * (SUGGESTIONS[language] || SUGGESTIONS.en).length,
    ),
  );

  useEffect(() => {
    if (!messages.length) return;
    const timeout = setTimeout(
      () => scrollRef.current?.scrollToEnd({ animated: !reduced }),
      60,
    );
    return () => clearTimeout(timeout);
  }, [messages.length, reduced]);

  const submit = async () => {
    const trimmed = content.trim();
    if (saving) return;
    if (!trimmed) {
      setError(t.questionEmpty);
      return;
    }
    if (trimmed.length > 10000) {
      setError(t.questionTooLong);
      return;
    }

    setError("");
    setContent("");
    setSaving(true);
    const pendingId = `pending-${Date.now()}`;
    setMessages((current) => [
      ...current,
      { id: `user-${pendingId}`, role: "user", text: trimmed },
      { id: pendingId, role: "assistant", pending: true },
    ]);

    const conversationalResponse = createConversationalAssistantMessage(
      trimmed,
      t,
    );
    if (conversationalResponse) {
      setMessages((current) =>
        current.map((message) =>
          message.id === pendingId ? conversationalResponse : message,
        ),
      );
      setSuggestionOffset((current) => current + 3);
      setSaving(false);
      return;
    }

    try {
      const alertHeaders = user ? undefined : await guestAlertHeaders();
      const request = user
        ? authenticatedRequest
        : (operation) => operation(undefined);
      track("core_action_started");
      const detail = await request((token) =>
        api.createQuestion(
          token,
          {
            content: trimmed,
            external_ai: externalAI,
            language: ["en", "rw", "fr"].includes(language) ? language : "rw",
          },
          alertHeaders,
        ),
      );
      track("core_action_completed");
      const assistantMessage = {
        ...createAssistantMessage(detail, t, trimmed),
        detail,
      };
      setMessages((current) =>
        current.map((message) =>
          message.id === pendingId ? assistantMessage : message,
        ),
      );
    } catch (requestError) {
      track("core_action_failed");
      setMessages((current) =>
        current.filter(
          (message) =>
            message.id !== pendingId && message.id !== `user-${pendingId}`,
        ),
      );
      setContent(trimmed);
      setError(getErrorMessage(requestError, t));
    } finally {
      setSuggestionOffset((current) => current + 3);
      setSaving(false);
    }
  };

  const [suggestions, setSuggestions] = useState(() =>
    getSuggestedQuestions(content, language, suggestionOffset),
  );
  useEffect(() => {
    const timer = setTimeout(() => {
      setSuggestions(
        getSuggestedQuestions(content, language, suggestionOffset),
      );
    }, 200);
    return () => clearTimeout(timer);
  }, [content, language, suggestionOffset]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <Animated.View entering={reduced ? undefined : FadeInUp.duration(220)} style={styles.headerWrap}>
          <ScreenHeader
            navigation={navigation}
            right={<LanguageSelector />}
            title={t.questionTitle}
          />
        </Animated.View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.messageRow}>
            <View style={styles.aiAvatar}><Ionicons name="chatbubble-ellipses-outline" size={19} color={colors.secondaryText} /></View>
            <View style={styles.aiBubble}>
              <View style={styles.identityRow}>
                <AppText style={styles.identityLabel}>
                  {CHAT_LABELS.assistant}
                </AppText>
              </View>
              <AppText style={styles.welcomeText}>{t.questionIntro}</AppText>
              <AppText style={styles.privacyNotice}>{t.chatPrivacyNotice}</AppText>
            </View>
          </View>

          {messages.map((message) =>
            message.role === "user" ? (
              <View key={message.id} style={styles.userRow}>
                <View style={styles.userBubble}>
                  <AppText style={styles.userText}>{message.text}</AppText>
                </View>
              </View>
            ) : (
              <View key={message.id}>
                <AssistantBubble
                  colors={colors}
                  key={message.id}
                  message={message}
                  styles={styles}
                  t={t}
                />
                <AnswerReview detail={message.detail} />
              </View>
            ),
          )}

          <SettingsGroup label={CHAT_LABELS.suggestions}>
            {suggestions.map((suggestion) => (
              <SettingsRow
                key={suggestion.text}
                icon="help-circle-outline"
                label={suggestion.text}
                trailing="create-outline"
                onPress={() => {
                  setContent(suggestion.text);
                  setError("");
                  inputRef.current?.focus();
                }}
              />
            ))}
          </SettingsGroup>
        </ScrollView>

        <View style={[styles.composerDock, !user && styles.guestComposerDock]}>
          {error ? <InlineNotice message={error} /> : null}
          <View style={styles.composer}>
            <TextInput
              accessibilityLabel={t.questionContent}
              autoCorrect
              editable={!saving}
              maxLength={10000}
              multiline
              onChangeText={(value) => {
                setContent(value);
                if (error) setError("");
              }}
              onSubmitEditing={submit}
              placeholder={t.questionPlaceholder}
              placeholderTextColor={colors.mutedText}
              ref={inputRef}
              returnKeyType="send"
              style={styles.composerInput}
              value={content}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.submitQuestion}
              disabled={
                saving || !content.trim()
              }
              onPress={submit}
              style={({ pressed }) => [
                styles.sendButton,
                (!content.trim() || saving) &&
                  styles.sendButtonDisabled,
                pressed && styles.pressed,
              ]}
            >
              {saving ? (
                <ActivityIndicator
                  color={colors.primaryButtonText}
                  size="small"
                />
              ) : (
                <Ionicons
                  color={colors.primaryButtonText}
                  name="arrow-up"
                  size={19}
                />
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.creamLight },
    flex: { flex: 1 },
    headerWrap: { paddingHorizontal: layout.gutter },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    messages: {
      flexGrow: 1,
      paddingHorizontal: layout.gutter,
      paddingTop: spacing.xl,
      paddingBottom: spacing.lg,
      gap: spacing.md,
    },
    messageRow: {
      alignSelf: "stretch",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
    },
    aiAvatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
    },
    aiBubble: {
      flex: 1,
      padding: spacing.md,
      borderRadius: radii.lg,
      borderTopLeftRadius: radii.sm,
      backgroundColor: colors.white,
      gap: spacing.md,
      ...getShadows(colors).card,
    },
    identityRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    identityLabel: {
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 12,
    },
    privacyNotice: { color: colors.secondaryText, fontSize: 13, lineHeight: 19, marginTop: spacing.xs },
    welcomeText: { color: colors.ink, lineHeight: 23 },
    userRow: { alignItems: "flex-end", paddingLeft: spacing.xxl },
    userBubble: {
      maxWidth: "88%",
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.lg,
      borderBottomRightRadius: radii.sm,
      backgroundColor: colors.workspaceSurface,
    },
    userText: { color: colors.workspaceText, lineHeight: 23 },
    answerSection: { gap: spacing.xs },
    sectionLabel: {
      color: colors.ink,
      fontFamily: typography.family.bodySemibold,
      fontSize: 13,
    },
    answerText: { color: colors.ink, fontSize: 16, lineHeight: 25 },
    bodyText: { color: colors.inkSecondary, lineHeight: 23 },
    sourcesSection: {
      gap: spacing.xs,
      paddingTop: spacing.sm,
      paddingLeft: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    sourceHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    sourceText: { color: colors.inkSecondary, fontSize: 12, lineHeight: 18 },
    composerDock: {
      paddingHorizontal: layout.gutter,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
      gap: spacing.xs,
      backgroundColor: colors.creamLight,
    },
    guestComposerDock: { paddingBottom: spacing.huge + spacing.xl },
    composer: {
      minHeight: 54,
      maxHeight: 132,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.pill,
      backgroundColor: colors.white,
      flexDirection: "row",
      alignItems: "flex-end",
      ...getShadows(colors).floating,
    },
    composerInput: {
      flex: 1,
      minHeight: 50,
      maxHeight: 116,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
      color: colors.ink,
      fontFamily: typography.family.body,
      fontSize: 15,
      lineHeight: 21,
    },
    sendButton: {
      width: 48,
      height: 48,
      marginBottom: spacing.xs,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.orange,
    },
    sendButtonDisabled: { opacity: 0.42 },
    pressed: { opacity: 0.78, transform: [{ scale: 0.97 }] },
  });
