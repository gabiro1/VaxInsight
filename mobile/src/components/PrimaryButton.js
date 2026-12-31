import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

export function PrimaryButton({ label, onPress, loading = false, disabled = false, icon }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        (disabled || loading) && styles.disabled,
        pressed && !disabled && !loading && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.primaryButtonText} />
      ) : (
        <>
          <AppText style={styles.label}>{label}</AppText>
          {icon}
        </>
      )}
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, loading = false, disabled = false, icon }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondary,
        (disabled || loading) && styles.disabledSecondary,
        pressed && !disabled && !loading && styles.pressedSecondary,
      ]}
    >
      {loading ? (
         <ActivityIndicator color={colors.primaryAccent} />
      ) : (
        <>
          {icon}
          <AppText style={styles.secondaryLabel}>{label}</AppText>
        </>
      )}
    </Pressable>
  );
}

export function DangerButton({ label, onPress, loading = false, disabled = false }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.danger,
        (disabled || loading) && styles.disabled,
        pressed && !disabled && !loading && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.statusText} />
      ) : (
        <AppText style={styles.dangerLabel}>{label}</AppText>
      )}
    </Pressable>
  );
}

export function TextButton({ label, onPress, inverse = false }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.textTarget, pressed && styles.textPressed]}
    >
      <AppText style={[styles.textLabel, inverse && styles.textInverse]}>{label}</AppText>
    </Pressable>
  );
}

const createStyles = (colors) => StyleSheet.create({
  button: {
    minHeight: layout.controlHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.sm,
    backgroundColor: colors.primaryAccent,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.sm,
    ...getShadows(colors).card,
  },
  label: {
    color: colors.primaryButtonText,
    fontFamily: typography.family.bodySemibold,
    flexShrink: 1, textAlign: "center", paddingVertical: spacing.xs,
    fontSize: 15,
  },
  pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.48 },
  secondary: {
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: layout.controlHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryLabel: {
    color: colors.primaryText,
    fontFamily: typography.family.bodySemibold,
    flexShrink: 1, textAlign: "center", paddingVertical: spacing.xs,
    fontSize: 15,
  },
  pressedSecondary: { backgroundColor: colors.surfaceSecondary },
  disabledSecondary: { opacity: 0.45 },
  danger: {
    minHeight: layout.controlHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.sm,
    backgroundColor: colors.error,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerLabel: {
    color: colors.statusText,
    fontFamily: typography.family.bodySemibold,
    flexShrink: 1, textAlign: "center", paddingVertical: spacing.xs,
    fontSize: 15,
  },
  textLabel: {
    color: colors.primaryText,
    fontFamily: typography.family.bodySemibold,
    fontSize: 14,
  },
  textInverse: { color: colors.inverseText },
  textTarget: { minHeight: layout.touchTarget, justifyContent: "center" },
  textPressed: { opacity: 0.58 },
});
