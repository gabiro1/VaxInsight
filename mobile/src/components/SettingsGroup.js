import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../context/ThemeContext";
import { getShadows, radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

export function SettingsRow({ icon, label, value, onPress, expanded, destructive = false, disabled = false, trailing = "chevron-forward" }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityState={{ disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, disabled && styles.disabledRow, pressed && styles.pressed]}
    >
      <View style={styles.rowIcon}>
        <Ionicons color={disabled ? colors.mutedText : destructive ? colors.error : colors.secondaryText} name={icon} size={20} />
      </View>
      <AppText style={[styles.rowLabel, destructive && { color: colors.error }]}>{label}</AppText>
      {value ? <AppText style={styles.rowValue} numberOfLines={1}>{value}</AppText> : null}
      {trailing && <Ionicons color={colors.mutedText} name={trailing} size={17} />}
    </Pressable>
  );
}

export function SettingsGroup({ label, children }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View style={styles.groupWrapper}>
      {label ? <AppText style={styles.groupLabel}>{label.toUpperCase()}</AppText> : null}
      <View style={styles.group}>{children}</View>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  groupWrapper: { gap: spacing.xs },
  groupLabel: { color: colors.mutedText, fontFamily: typography.family.bodySemibold, fontSize: 12, letterSpacing: 0.7, marginLeft: spacing.sm },
  group: { overflow: "hidden", borderRadius: radii.md, backgroundColor: colors.surface, ...getShadows(colors).card },
  row: { minHeight: 58, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm, flexDirection: "row", alignItems: "center", gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, color: colors.primaryText, fontFamily: typography.family.bodySemibold, fontSize: 15, lineHeight: 21 },
  rowValue: { maxWidth: 128, color: colors.mutedText, fontSize: 14, lineHeight: 20 },
  disabledRow: { opacity: 0.48 },
  pressed: { opacity: 0.68 },
});
