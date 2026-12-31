import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { languageOptions, translations } from "../i18n/translations";
import { radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

export function LanguageSelector({ inverse = false }) {
  const { language, setLanguage, t } = useLanguage();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const styles = createStyles(colors, inverse);
  const currentLanguage = languageOptions.find((option) => option.code === language);

  return (
    <View style={styles.anchor}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t.languageSwitchLabel}. ${t.languageName}`}
        accessibilityHint={t.languageSwitchHint}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={({ pressed }) => [styles.container, pressed && styles.pressed]}
      >
        <Ionicons
          color={inverse ? colors.inverseText : colors.icon}
          name="globe-outline"
          size={16}
        />
        <AppText
          style={[styles.label, { color: inverse ? colors.inverseText : colors.primaryText }]}
        >
          {currentLanguage?.flag} {language.toUpperCase()}
        </AppText>
        <Ionicons
          color={inverse ? colors.inverseText : colors.icon}
          name="chevron-down"
          size={14}
        />
      </Pressable>

      {open ? (
        <Modal transparent visible onRequestClose={() => setOpen(false)}>
          <View style={styles.overlay}>
            <Pressable
              accessible={false}
              onPress={() => setOpen(false)}
              style={StyleSheet.absoluteFill}
            />
            <View accessibilityViewIsModal style={styles.dropdown}>
              <AppText accessibilityRole="header" variant="section" style={styles.dropdownTitle}>
                {t.languageSwitchLabel}
              </AppText>
              <ScrollView contentContainerStyle={styles.options}>
                {languageOptions.map((option) => {
                  const selected = option.code === language;
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityLabel={translations[option.code].languageName}
                      accessibilityState={{ selected }}
                      key={option.code}
                      onPress={() => {
                        setLanguage(option.code);
                        setOpen(false);
                      }}
                      style={({ pressed }) => [
                        styles.option,
                        selected && styles.selectedOption,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.optionStart}>
                        <AppText style={styles.flag}>{option.flag}</AppText>
                        <AppText style={styles.optionLabel}>{translations[option.code].languageName}</AppText>
                      </View>
                      <Ionicons
                        color={selected ? colors.accentText : colors.mutedText}
                        name={selected ? "checkmark-circle" : "ellipse-outline"}
                        size={22}
                      />
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.cancel}
                onPress={() => setOpen(false)}
                style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
              >
                <AppText style={styles.cancelLabel}>{t.cancel}</AppText>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const createStyles = (colors, inverse) => StyleSheet.create({
  anchor: { position: "relative", zIndex: 20 },
  container: {
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: inverse ? colors.whiteScrim : colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  label: {
    fontFamily: typography.family.bodySemibold,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    backgroundColor: colors.overlay,
  },
  dropdown: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "100%",
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.elevatedSurface,
    borderWidth: 1,
    borderColor: colors.border,
    zIndex: 30,
    elevation: 8,
    shadowColor: colors.primaryText,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  dropdownTitle: { marginBottom: spacing.md, color: colors.primaryText },
  options: { gap: spacing.xs },
  option: {
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionStart: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 },
  flag: { fontSize: 20, lineHeight: 24 },
  selectedOption: {
    borderColor: colors.inputBorder,
    backgroundColor: colors.surfaceSecondary,
  },
  optionLabel: {
    flexShrink: 1,
    color: colors.primaryText,
    fontFamily: typography.family.bodySemibold,
  },
  cancelButton: { alignSelf: "flex-end", marginTop: spacing.md, minHeight: 48, justifyContent: "center" },
  cancelLabel: { color: colors.accentText, fontFamily: typography.family.bodySemibold },
  pressed: { opacity: 0.72 },
});
