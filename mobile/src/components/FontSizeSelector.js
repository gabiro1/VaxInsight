import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import { useFontSize } from "../context/FontSizeContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

const options = [
  { key: "small", label: "textSizeSmall", previewSize: 15 },
  { key: "default", label: "textSizeDefault", previewSize: 19 },
  { key: "large", label: "textSizeLarge", previewSize: 24 },
];

export function FontSizeSelector() {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { preference, setPreference } = useFontSize();
  const styles = createStyles(colors);

  return (
    <View style={styles.wrapper}>
      <AppText variant="section">{t.textSize}</AppText>
      <AppText style={styles.description}>{t.textSizeDescription}</AppText>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = preference === option.key;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityLabel={t[option.label]}
              accessibilityState={{ selected }}
              key={option.key}
              onPress={() => setPreference(option.key)}
              style={({ pressed }) => [
                styles.option,
                selected && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.preview, selected && styles.selectedPreview]}>
                <AppText style={[styles.previewText, { fontSize: option.previewSize }]}>A</AppText>
              </View>
              <AppText style={styles.label}>{t[option.label]}</AppText>
              <Ionicons
                color={selected ? colors.primaryAccent : colors.mutedText}
                name={selected ? "checkmark-circle" : "ellipse-outline"}
                size={21}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    wrapper: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      gap: spacing.xs,
      ...getShadows(colors).card,
    },
    description: { color: colors.secondaryText, marginBottom: spacing.sm },
    options: { flexDirection: "row", gap: spacing.xs },
    option: {
      flex: 1,
      minHeight: 88,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.xs,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xxs,
    },
    selected: { borderColor: colors.primaryAccent, backgroundColor: colors.accentBackground },
    preview: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
    },
    selectedPreview: { backgroundColor: colors.surface },
    previewText: { color: colors.primaryText, fontFamily: typography.family.heading, lineHeight: 29 },
    label: { color: colors.primaryText, fontFamily: typography.family.bodySemibold, textAlign: "center" },
    pressed: { opacity: 0.78 },
  });
}
