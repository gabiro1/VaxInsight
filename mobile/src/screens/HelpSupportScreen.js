import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FaqPanel } from "./FaqScreens";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { SUPPORT_EMAIL } from "../config";
import {
  getShadows,
  layout,
  radii,
  spacing,
  typography,
} from "../theme/tokens";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { PrimaryButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { getErrorMessage } from "../utils/errors";

function FaqItem({ icon, question, answer }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [expanded, setExpanded] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={question}
      accessibilityState={{ expanded }}
      onPress={() => setExpanded((current) => !current)}
      style={({ pressed }) => [styles.faqItem, pressed && styles.pressed]}
    >
      <View style={styles.faqIcon}>
        <Ionicons color={colors.primaryAccent} name={icon} size={18} />
      </View>
      <View style={styles.faqCopy}>
        <AppText style={styles.faqQuestion}>{question}</AppText>
        {expanded ? <AppText style={styles.faqAnswer}>{answer}</AppText> : null}
      </View>
      <Ionicons
        color={colors.mutedText}
        name={expanded ? "chevron-up" : "chevron-down"}
        size={18}
      />
    </Pressable>
  );
}

export function HelpSupportScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { user } = useAuth();
  const styles = createStyles(colors);
  const [notice, setNotice] = useState("");

  const openSupportEmail = async () => {
    if (!SUPPORT_EMAIL) {
      setNotice(t.supportEmailNotConfigured);
      return;
    }

    const subject = encodeURIComponent("VaxInfo support request");
    const body = encodeURIComponent(
      `Hello VaxInfo support,\n\nAccount email: ${user?.email || ""}\n\nDescribe the issue:\n`,
    );

    try {
      const url = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
      if (!(await Linking.canOpenURL(url)))
        throw new Error("Email unavailable");
      await Linking.openURL(url);
    } catch (error) {
      setNotice(getErrorMessage(error, t));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader navigation={navigation} title={t.helpSupportTitle} />

        <AppText style={styles.description}>
          {t.supportScreenDescription}
        </AppText>
        {notice ? <InlineNotice message={notice} /> : null}

        <View style={styles.contactCard}>
          <View style={styles.contactIcon}>
            <Ionicons
              color={colors.primaryAccent}
              name="headset-outline"
              size={25}
            />
          </View>
          <AppText variant="section" style={styles.contactTitle}>
            {t.contactSupport}
          </AppText>
          <AppText style={styles.contactDescription}>
            {t.contactSupportDescription}
          </AppText>
          <PrimaryButton
            label={t.contactSupport}
            onPress={openSupportEmail}
            icon={
              <Ionicons
                color={colors.primaryButtonText}
                name="mail-outline"
                size={18}
              />
            }
          />
        </View>

        <FaqPanel />
        <View style={styles.faqSection}>
          <AppText style={styles.sectionLabel}>
            {(t.commonQuestions || "Common questions").toUpperCase()}
          </AppText>
          <View style={styles.faqCard}>
            <FaqItem
              icon="key-outline"
              question={t.forgotPassword}
              answer={t.resetPasswordIntro}
            />
            <FaqItem
              icon="mail-unread-outline"
              question={t.verificationPending}
              answer={t.verifyEmailIntro}
            />
            <FaqItem
              icon="people-outline"
              question={t.reviewerAssignmentsOnlyTitle}
              answer={t.reviewerAssignmentsOnlyDescription}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    scroll: {
      flexGrow: 1,
      padding: layout.gutter,
      paddingBottom: spacing.huge + 84,
      gap: spacing.md,
    },
    description: {
      color: colors.secondaryText,
      fontSize: 14,
      lineHeight: 20,
      marginBottom: spacing.xs,
    },
    contactCard: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      gap: spacing.sm,
      ...getShadows(colors).card,
    },
    contactIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentBackground,
      marginBottom: spacing.xs,
    },
    contactTitle: { color: colors.primaryText },
    contactDescription: {
      color: colors.secondaryText,
      lineHeight: 20,
      marginBottom: spacing.sm,
    },
    faqSection: { gap: spacing.xs },
    sectionLabel: {
      color: colors.mutedText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 11,
      letterSpacing: 0.7,
      marginLeft: spacing.sm,
    },
    faqCard: {
      overflow: "hidden",
      borderRadius: radii.md,
      backgroundColor: colors.surface,
      ...getShadows(colors).card,
    },
    faqItem: {
      minHeight: 64,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    faqIcon: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentBackground,
    },
    faqCopy: { flex: 1, gap: spacing.xs },
    faqQuestion: {
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 14,
      lineHeight: 20,
    },
    faqAnswer: { color: colors.secondaryText, fontSize: 13, lineHeight: 19 },
    pressed: { opacity: 0.7 },
  });
