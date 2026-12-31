import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { getShadows, radii, spacing } from "../theme/tokens";
import { AppText } from "./AppText";
import { StatusPill } from "./StatusPill";

export function narrativeCardStyle(colors, detail = false) {
  return {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: detail ? radii.lg : radii.md,
    padding: detail ? spacing.lg : spacing.md,
    gap: spacing.md,
    ...getShadows(colors).card,
  };
}

export function NarrativeCard({ content, status, tone, onPress, children }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[status, content].join(". ")}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <View style={styles.status}><StatusPill label={status} tone={tone} /></View>
        <Ionicons color={colors.muted} name="chevron-forward" size={19} />
      </View>
      <AppText numberOfLines={5} style={styles.content}>{content}</AppText>
      {children}
    </Pressable>
  );
}

const createStyles = colors => StyleSheet.create({
  card: narrativeCardStyle(colors),
  top: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  status: { flex: 1 },
  content: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
});
