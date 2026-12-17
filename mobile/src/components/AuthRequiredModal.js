import { Ionicons } from "@expo/vector-icons";
import { Modal, StyleSheet, View } from "react-native";

import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { AppText } from "./AppText";
import { PrimaryButton, SecondaryButton, TextButton } from "./PrimaryButton";

export function AuthRequiredModal({
  visible,
  feature = "question",
  onClose,
  onLogin,
  onRegister,
}) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const description = feature === "narrative"
    ? t.authenticationRequiredNarrativeDescription
    : t.authenticationRequiredQuestionDescription;

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons color={colors.primaryAccent} name="lock-closed-outline" size={24} />
          </View>
          <AppText accessibilityRole="header" variant="section" style={styles.title}>
            {t.authenticationRequiredTitle}
          </AppText>
          <AppText style={styles.description}>{description}</AppText>
          <View style={styles.actions}>
            <PrimaryButton label={t.login} onPress={onLogin} />
            <SecondaryButton label={t.createAccount} onPress={onRegister} />
          </View>
          <View style={styles.closeRow}>
            <TextButton label={t.close} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors) => StyleSheet.create({
  overlay: {
    flex: 1,
    padding: layout.gutter,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.overlay,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.elevatedSurface,
    ...getShadows(colors).floating,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accentBackground,
  },
  title: { marginTop: spacing.md, color: colors.primaryText },
  description: { marginTop: spacing.xs, color: colors.secondaryText, lineHeight: 22 },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
  closeRow: { alignItems: "center", marginTop: spacing.sm },
});
