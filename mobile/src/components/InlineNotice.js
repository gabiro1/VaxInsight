import { ErrorShake } from "./FeedbackMotion";
import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { StyleSheet } from "react-native";

import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { radii, spacing } from "../theme/tokens";
import { AppText } from "./AppText";

export function InlineNotice({ message, tone = "error" }) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const styles = createStyles(colors);

  useEffect(() => {
    if (message) showToast(message, { tone });
  }, [message, showToast, tone]);

  if (!message) return null;
  const palette = tone === "success"
    ? { background: colors.successBackground, icon: colors.success, text: colors.success, name: "checkmark-circle-outline" }
    : { background: colors.errorBackground, icon: colors.error, text: colors.error, name: "information-circle-outline" };

  return (
    <ErrorShake error={tone === "error" && message} accessibilityRole="alert" style={[styles.notice, { backgroundColor: palette.background }]}>
      <Ionicons color={palette.icon} name={palette.name} size={19} />
      <AppText style={[styles.text, { color: palette.text }]}>{message}</AppText>
    </ErrorShake>
  );
}

const createStyles = (colors) => StyleSheet.create({
  notice: {
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "flex-start",
  },
  text: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
});
