import { StyleSheet, View } from "react-native";

import { useTheme } from "../context/ThemeContext";
import { radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

export function StatusPill({ label, tone = "neutral" }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const tones = {
    neutral: { background: colors.surfaceSecondary, text: colors.secondaryText },
    accent: { background: colors.accentBackground, text: colors.accentText },
    success: { background: colors.successBackground, text: colors.success },
    warning: { background: colors.warningBackground, text: colors.warning },
  };
  const palette = tones[tone] || tones.neutral;
  return (
    <View style={[styles.pill, { backgroundColor: palette.background }]}>
      <AppText style={[styles.label, { color: palette.text }]}>{label}</AppText>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  pill: { maxWidth: "100%", alignSelf: "flex-start", borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  label: { fontFamily: typography.family.bodySemibold, fontSize: 12 },
});
