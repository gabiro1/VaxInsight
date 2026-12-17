import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";

import { useFontSize } from "../context/FontSizeContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

export function InputField({ label, error, style, ...props }) {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const { fontScale } = useFontSize();
  const styles = createStyles(colors, fontScale);
  const scriptStyle = language === "ar" || language === "am" ? styles.systemScript : null;
  const directionStyle = language === "ar" ? styles.rtlInput : null;
  return (
    <View style={[styles.wrapper, style]}>
      <AppText style={styles.label}>{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedText}
        style={[styles.input, scriptStyle, directionStyle, error && styles.inputError]}
        {...props}
      />
      {error ? <AppText style={styles.error}>{error}</AppText> : null}
    </View>
  );
}

export function PasswordField({ label, error, ...props }) {
  const [visible, setVisible] = useState(false);
  const { colors } = useTheme();
  const { language, t } = useLanguage();
  const { fontScale } = useFontSize();
  const styles = createStyles(colors, fontScale);
  const scriptStyle = language === "ar" || language === "am" ? styles.systemScript : null;
  const directionStyle = language === "ar" ? styles.rtlInput : null;

  return (
    <View style={styles.wrapper}>
      <AppText style={styles.label}>{label}</AppText>
      <View style={[styles.passwordContainer, error && styles.inputError]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.mutedText}
          secureTextEntry={!visible}
          style={[styles.passwordInput, scriptStyle, directionStyle]}
          {...props}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? t.hidePassword : t.showPassword}
          hitSlop={8}
          onPress={() => setVisible((current) => !current)}
          style={styles.visibilityButton}
        >
          <Ionicons
            color={colors.mutedText}
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={20}
          />
        </Pressable>
      </View>
      {error ? <AppText style={styles.error}>{error}</AppText> : null}
    </View>
  );
}

export function MultilineField({ label, error, style, ...props }) {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const { fontScale } = useFontSize();
  const styles = createStyles(colors, fontScale);
  const scriptStyle = language === "ar" || language === "am" ? styles.systemScript : null;
  const directionStyle = language === "ar" ? styles.rtlInput : null;
  return (
    <View style={[styles.wrapper, style]}>
      <AppText style={styles.label}>{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        multiline
        numberOfLines={8}
        placeholderTextColor={colors.mutedText}
        style={[styles.multilineInput, scriptStyle, directionStyle, error && styles.inputError]}
        textAlignVertical="top"
        {...props}
      />
      {error ? <AppText style={styles.error}>{error}</AppText> : null}
    </View>
  );
}

const createStyles = (colors, fontScale) => StyleSheet.create({
  wrapper: { gap: spacing.xs },
  systemScript: { fontFamily: Platform.select({ android: "sans", ios: "System" }) },
  rtlInput: { writingDirection: "rtl", textAlign: "right" },
  label: { fontFamily: typography.family.bodySemibold, fontSize: 13 * fontScale, color: colors.primaryText },
  input: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radii.sm,
    backgroundColor: colors.inputBackground,
    color: colors.primaryText,
    fontFamily: typography.family.body,
    fontSize: 16 * fontScale,
  },
  multilineInput: {
    minHeight: 190,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radii.sm,
    backgroundColor: colors.inputBackground,
    color: colors.primaryText,
    fontFamily: typography.family.body,
    fontSize: 16 * fontScale,
    lineHeight: 24 * fontScale,
  },
  passwordContainer: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radii.sm,
    backgroundColor: colors.inputBackground,
    flexDirection: "row",
    alignItems: "center",
  },
  passwordInput: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: spacing.md,
    color: colors.primaryText,
    fontFamily: typography.family.body,
    fontSize: 16 * fontScale,
  },
  visibilityButton: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  inputError: { borderColor: colors.error },
  error: { color: colors.error, fontSize: 12 * fontScale, lineHeight: 17 * fontScale },
});
