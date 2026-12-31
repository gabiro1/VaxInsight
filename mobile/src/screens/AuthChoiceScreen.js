import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
import { LanguageSelector } from "../components/LanguageSelector";
import { PrimaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

function AuthPathCard({ icon, title, description, action, onPress, accent }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${action}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        accent && styles.accentCard,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={[styles.iconCircle, accent && styles.accentIconCircle]}>
        <Ionicons
          color={accent ? colors.primaryButtonText : colors.secondaryText}
          name={icon}
          size={23}
        />
      </View>
      <View style={styles.cardCopy}>
        <AppText variant="card">{title}</AppText>
        <AppText style={styles.cardDescription}>{description}</AppText>
      </View>
      <View style={styles.cardActionRow}>
        <AppText style={[styles.cardAction, accent && styles.accentAction]}>
          {action}
        </AppText>
      </View>
    </Pressable>
  );
}

export function AuthChoiceScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.chooseTitle} />

        <View style={styles.intro}>
          <AppText style={styles.description}>{t.chooseDescription}</AppText>
        </View>

        <View style={styles.cards}>
          <AuthPathCard
            action={t.register}
            accent
            description={t.createAccountDescription}
            icon="person-add-outline"
            onPress={() => navigation.navigate("Register")}
            title={t.createAccount}
          />
          <AuthPathCard
            action={t.signIn}
            description={t.signInDescription}
            icon="log-in-outline"
            onPress={() => navigation.navigate("Login")}
            title={t.existingAccount}
          />
        </View>

        <View style={styles.backText}>
          <TextButton label={t.back} onPress={() => navigation.goBack()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.creamLight },
    scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.xxl },
    intro: { marginTop: spacing.md, maxWidth: 410 },
    eyebrow: {
      color: colors.secondaryText,
      fontFamily: typography.family.bodyBold,
      fontSize: 12,
      letterSpacing: 1.8,
      marginBottom: spacing.sm,
    },
    title: { letterSpacing: -0.7 },
    description: { marginTop: spacing.sm, maxWidth: 340 },
    cards: { gap: spacing.md, marginTop: spacing.xxl },
    card: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.border,
      ...getShadows(colors).card,
    },
    accentCard: {
      borderColor: colors.inputBorder,
      backgroundColor: colors.surfaceSecondary,
    },
    cardPressed: { transform: [{ scale: 0.985 }], opacity: 0.9 },
    iconCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },
    accentIconCircle: { backgroundColor: colors.orange },
    cardCopy: { marginTop: spacing.md },
    cardDescription: { marginTop: spacing.xs, maxWidth: 300 },
    cardActionRow: {
      marginTop: spacing.lg,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    cardAction: {
      color: colors.ink,
      fontFamily: typography.family.bodySemibold,
      fontSize: 14,
    },
    accentAction: { color: colors.accentText },
    backText: { alignItems: "center", marginTop: spacing.lg },
  });
