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
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { humanCopy, mayAsk } from "../utils/humanQuestions";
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
import { TextButton } from "../components/PrimaryButton";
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

function createConversationalAssistantMessage(question, t) {
  if (isGreeting(question)) {
    return {
      id: `assistant-${Date.now()}`,
      role: "assistant",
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
      directAnswer: t.assistantCourtesyAnswer,
      explanation: t.assistantCourtesyExplanation,
      considerations: t.assistantCourtesyConsiderations,
      sources: [t.assistantCourtesySources],
    };
  }

  return null;
}

import { AssistantSections } from "./AssistantSections";
import { assistantSections } from "../utils/assistantSections";

function createAssistantMessage(detail, t, question) {
  if (detail?.latest_analysis?.status === "ready" && assistantSections(detail.latest_analysis.answer)) {
    return { id: `assistant-${Date.now()}`, role: "assistant", structuredAnswer: detail.latest_analysis.answer };
  }
  const conversationalMessage = createConversationalAssistantMessage(
    question,
    t,
  );
  if (conversationalMessage) return conversationalMessage;

  const analysis = detail?.latest_analysis;
  const professionalResponse = detail?.latest_professional_response?.response;

  if (analysis?.status === "ready") {
    const sourceUrls = (analysis.explanation || "").match(/https?:\/\/[^\s|]+/g) || [];
    return {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      directAnswer: analysis.answer || t.aiUnavailableDescription,
      explanation: analysis.explanation || t.aiUnavailableDescription,
      considerations: analysis.limitations || t.professionalAnswerDescription,
      sources: [
        ...sourceUrls,
        [analysis.dataset_version, analysis.explanation_method]
          .filter(Boolean)
          .join(" | ") || t.sourceLinkUnavailable,
      ],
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
  if (message.structuredAnswer) return <View style={styles.aiBubble}><AssistantSections answer={message.structuredAnswer} style={styles.bodyText} /></View>;
  if (message.pending) {
    return (
      <View style={styles.messageRow}>
        <View style={styles.aiAvatar}>
          <Ionicons color={colors.orange} name="sparkles-outline" size={17} />
        </View>
        <View style={styles.aiBubble}>
          <View style={styles.identityRow}>
            <AppText style={styles.identityLabel}>
              {CHAT_LABELS.assistant}
            </AppText>
          </View>
          <View style={styles.pendingRow}>
            <ActivityIndicator color={colors.orange} size="small" />
            <AppText style={styles.pendingText}>{t.loading}</AppText>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.messageRow}>
      <View style={styles.aiAvatar}>
        <Ionicons color={colors.orange} name="sparkles-outline" size={17} />
      </View>
      <View style={styles.aiBubble}>
        <View style={styles.identityRow}>
          <AppText style={styles.identityLabel}>
            {CHAT_LABELS.assistant}
          </AppText>
          <View style={styles.identityDot} />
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
        <View style={styles.sourcesSection}>
          <View style={styles.sourceHeading}>
            <Ionicons color={colors.orange} name="book-outline" size={16} />
            <AppText style={styles.sectionLabel}>{CHAT_LABELS.sources}</AppText>
          </View>
          {message.sources.map((source) => (
            <AppText key={source} style={styles.sourceText}>
              {source}
            </AppText>
          ))}
        </View>
      </View>
    </View>
  );
}

export function QuestionComposerScreen({ navigation }) {
  const { language, t } = useLanguage();
  const { authenticatedRequest, user } = useAuth();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);
  const [content, setContent] = useState("");
  const [messages, setMessages] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [suggestionOffset, setSuggestionOffset] = useState(() =>
    Math.floor(
      Math.random() * (SUGGESTIONS[language] || SUGGESTIONS.en).length,
    ),
  );

  useEffect(() => {
    const timeout = setTimeout(
      () => scrollRef.current?.scrollToEnd({ animated: true }),
      60,
    );
    return () => clearTimeout(timeout);
  }, [messages.length]);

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
      { id: `user-${Date.now()}`, role: "user", text: trimmed },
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
      const request = user
        ? authenticatedRequest
        : (operation) => operation(undefined);
      const detail = await request((token) =>
        api.createQuestion(token, {
          content: trimmed,
          language: language === "en" ? "en" : "rw",
        }),
      );
      const assistantMessage = createAssistantMessage(detail, t, trimmed);
      setMessages((current) =>
        current.map((message) =>
          message.id === pendingId ? assistantMessage : message,
        ),
      );
    } catch (requestError) {
      setMessages((current) =>
        current.filter((message) => message.id !== pendingId),
      );
      setError(getErrorMessage(requestError, t));
    } finally {
      setSuggestionOffset((current) => current + 3);
      setSaving(false);
    }
  };

  const suggestions = getSuggestedQuestions(
    content,
    language,
    suggestionOffset,
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <View style={styles.headerWrap}>
          <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.questionTitle} />
          <View style={styles.intro}>
            <AppText style={styles.description}>{t.questionIntro}</AppText>
            {mayAsk(user) && <TextButton label={humanCopy(language).ask} onPress={() => navigation.navigate("AskHuman")} />}
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.messageRow}>
            <View style={styles.aiAvatar}>
              <Ionicons
                color={colors.orange}
                name="sparkles-outline"
                size={17}
              />
            </View>
            <View style={styles.aiBubble}>
              <View style={styles.identityRow}>
                <AppText style={styles.identityLabel}>
                  {CHAT_LABELS.assistant}
                </AppText>
                <View style={styles.identityDot} />
              </View>
              <AppText style={styles.welcomeText}>{t.questionIntro}</AppText>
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
              <AssistantBubble
                colors={colors}
                key={message.id}
                message={message}
                styles={styles}
                t={t}
              />
            ),
          )}

          <View style={styles.suggestionsSection}>
            <AppText style={styles.suggestionsLabel}>
              {CHAT_LABELS.suggestions}
            </AppText>
            <View style={styles.suggestionsList}>
              {suggestions.map((suggestion) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={suggestion.text}
                  key={suggestion.text}
                  onPress={() => {
                    setContent(suggestion.text);
                    setError("");
                    inputRef.current?.focus();
                  }}
                  style={({ pressed }) => [
                    styles.suggestion,
                    pressed && styles.pressed,
                  ]}
                >
                  <AppText style={styles.suggestionText}>
                    {suggestion.text}
                  </AppText>
                  <Ionicons
                    color={colors.orange}
                    name="arrow-forward"
                    size={15}
                  />
                </Pressable>
              ))}
            </View>
          </View>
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
              disabled={saving || !content.trim()}
              onPress={submit}
              style={({ pressed }) => [
                styles.sendButton,
                (!content.trim() || saving) && styles.sendButtonDisabled,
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
    intro: { marginTop: spacing.xl, gap: spacing.sm },
    description: { maxWidth: 370 },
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
      backgroundColor: colors.orangeLight,
      borderWidth: 1,
      borderColor: colors.orange,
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
      color: colors.orange,
      fontFamily: typography.family.bodySemibold,
      fontSize: 12,
    },
    identityDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.success,
    },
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
      borderLeftWidth: 3,
      borderLeftColor: colors.orange,
    },
    sourceHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    sourceText: { color: colors.inkSecondary, fontSize: 12, lineHeight: 18 },
    pendingRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    pendingText: { color: colors.inkSecondary, fontSize: 13 },
    suggestionsSection: { gap: spacing.sm, marginTop: spacing.xs },
    suggestionsLabel: {
      color: colors.muted,
      fontFamily: typography.family.bodySemibold,
      fontSize: 12,
      letterSpacing: 0.4,
      textTransform: "uppercase",
    },
    suggestionsList: { gap: spacing.xs },
    suggestion: {
      minHeight: 44,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    suggestionText: {
      flex: 1,
      color: colors.inkSecondary,
      fontSize: 13,
      lineHeight: 19,
    },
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
      width: 42,
      height: 42,
      marginBottom: spacing.xs,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.orange,
    },
    sendButtonDisabled: { opacity: 0.42 },
    pressed: { opacity: 0.78, transform: [{ scale: 0.97 }] },
  });
