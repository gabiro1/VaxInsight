import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getErrorMessage } from "../utils/errors";
import { useAuth } from "../context/AuthContext";
import { useFontSize } from "../context/FontSizeContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { languageOptions, translations } from "../i18n/translations";
import { getShadows, layout, radii, spacing, typography } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { InlineNotice } from "../components/InlineNotice";
import { ScreenHeader } from "../components/ScreenPrimitives";

const appearanceOptions = [
  { key: "system", label: "systemDefault", icon: "phone-portrait-outline" },
  { key: "light", label: "lightMode", icon: "sunny-outline" },
  { key: "dark", label: "darkMode", icon: "moon-outline" },
];

const textSizeOptions = [
  { key: "small", label: "textSizeSmall", icon: "remove-outline" },
  { key: "default", label: "textSizeDefault", icon: "reorder-three-outline" },
  { key: "large", label: "textSizeLarge", icon: "add-outline" },
];

function SettingsRow({ icon, label, value, onPress, disabled = false }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, disabled && styles.disabledRow, pressed && styles.pressed]}
    >
      <View style={styles.rowIcon}>
        <Ionicons color={disabled ? colors.mutedText : colors.icon} name={icon} size={17} />
      </View>
      <AppText style={styles.rowLabel}>{label}</AppText>
      {value ? <AppText style={styles.rowValue} numberOfLines={1}>{value}</AppText> : null}
      <Ionicons color={colors.mutedText} name="chevron-forward" size={17} />
    </Pressable>
  );
}

function SettingsGroup({ label, children }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View style={styles.groupWrapper}>
      <AppText style={styles.groupLabel}>{(label || "").toUpperCase()}</AppText>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

function SettingsPicker({ visible, title, options, selected, onClose, onSelect }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View accessibilityViewIsModal style={styles.pickerCard}>
          <View style={styles.pickerHeader}>
            <AppText variant="section" style={styles.pickerTitle}>{title}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8}>
              <Ionicons color={colors.icon} name="close" size={22} />
            </Pressable>
          </View>
          <View style={styles.pickerOptions}>
            {options.map((option) => {
              const isSelected = option.key === selected;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={option.accessibilityLabel || option.label}
                  accessibilityState={{ selected: isSelected }}
                  key={option.key}
                  onPress={() => onSelect(option.key)}
                  style={({ pressed }) => [styles.pickerOption, isSelected && styles.selectedPickerOption, pressed && styles.pressed]}
                >
                  <Ionicons color={isSelected ? colors.primaryAccent : colors.icon} name={option.icon} size={20} />
                  <AppText style={styles.pickerOptionLabel}>{option.label}</AppText>
                  <Ionicons color={isSelected ? colors.primaryAccent : colors.mutedText} name={isSelected ? "checkmark-circle" : "ellipse-outline"} size={21} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function SettingsScreen({ navigation }) {
  const { language, setLanguage, t } = useLanguage();
  const { colors, preference: appearancePreference, setPreference: setAppearancePreference } = useTheme();
  const { preference: textSizePreference, setPreference: setTextSizePreference } = useFontSize();
  const { deleteAccount } = useAuth();
  const styles = createStyles(colors);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [picker, setPicker] = useState(null);
  const [notice, setNotice] = useState("");

  const deleteMyAccount = async () => {
    setError("");
    setBusy(true);
    try {
      await deleteAccount();
    } catch (requestError) {
      setBusy(false);
      setError(getErrorMessage(requestError, t));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ScreenHeader navigation={navigation} title={t.accountSettings} />

        <AppText style={styles.description}>{t.settingsDescription}</AppText>
        {error ? <InlineNotice message={error} /> : null}
        {notice ? <InlineNotice message={notice} tone="success" /> : null}

        <SettingsGroup label={t.settingsAccountSection}>
          <SettingsRow icon="person-outline" label={t.profile} onPress={() => navigation.navigate("Account")} />
        </SettingsGroup>

        <SettingsGroup label={t.settingsPreferencesSection}>
          <SettingsRow icon="notifications-outline" label={t.notifications} onPress={() => navigation.navigate("NotificationSettings")} />
          <SettingsRow
            icon="language-outline"
            label={t.languageSwitchLabel}
            value={translations[language].languageName}
            onPress={() => setPicker("language")}
          />
          <SettingsRow
            icon="moon-outline"
            label={t.appearance}
            value={appearancePreference === "system" ? t.systemDefault : appearancePreference === "dark" ? t.darkMode : t.lightMode}
            onPress={() => setPicker("appearance")}
          />
          <SettingsRow
            icon="text-outline"
            label={t.textSize}
            value={t[textSizeOptions.find((option) => option.key === textSizePreference)?.label || "textSizeDefault"]}
            onPress={() => setPicker("textSize")}
          />
        </SettingsGroup>

        <SettingsGroup label={t.settingsSupportSection}>
          <SettingsRow icon="help-circle-outline" label={t.helpSupportTitle} onPress={() => navigation.navigate("HelpSupport")} />
          <SettingsRow icon="shield-checkmark-outline" label={t.privacyPolicy} onPress={() => setNotice(t.settingsUnavailable)} />
        </SettingsGroup>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.deleteAccount}
          onPress={() => setConfirmDelete(true)}
          style={({ pressed }) => [styles.deleteRow, pressed && styles.pressed]}
        >
          <AppText style={styles.deleteLabel}>{t.deleteAccount}</AppText>
        </Pressable>
      </ScrollView>
      <ConfirmDialog
        cancelLabel={t.cancel}
        confirmLabel={t.deleteAccount}
        description={t.confirmDeleteAccountDescription}
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          await deleteMyAccount();
        }}
        title={t.confirmDeleteAccountTitle}
        visible={confirmDelete}
      />
      <SettingsPicker
        onClose={() => setPicker(null)}
        onSelect={(key) => {
          if (picker === "language") setLanguage(key);
          if (picker === "appearance") setAppearancePreference(key);
          if (picker === "textSize") setTextSizePreference(key);
          setPicker(null);
        }}
        options={
          picker === "language"
            ? languageOptions.map((option) => ({
                key: option.code,
                icon: "globe-outline",
                label: translations[option.code].languageName,
              }))
            : picker === "appearance"
              ? appearanceOptions.map((option) => ({ ...option, label: t[option.label] }))
              : textSizeOptions.map((option) => ({ ...option, label: t[option.label] }))
        }
        selected={picker === "language" ? language : picker === "appearance" ? appearancePreference : textSizePreference}
        title={picker === "language" ? t.languageSwitchLabel : picker === "appearance" ? t.appearance : t.textSize}
        visible={Boolean(picker)}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 84, gap: spacing.md },
  description: { color: colors.secondaryText, fontSize: 14, lineHeight: 20, marginBottom: spacing.xs },
  groupWrapper: { gap: spacing.xs },
  groupLabel: { color: colors.mutedText, fontFamily: typography.family.bodySemibold, fontSize: 11, letterSpacing: 0.7, marginLeft: spacing.sm },
  group: { overflow: "hidden", borderRadius: radii.md, backgroundColor: colors.surface, ...getShadows(colors).card },
  row: { minHeight: 58, paddingHorizontal: spacing.sm, flexDirection: "row", alignItems: "center", gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, color: colors.primaryText, fontFamily: typography.family.bodySemibold, fontSize: 14, lineHeight: 20 },
  rowValue: { maxWidth: 128, color: colors.mutedText, fontSize: 14, lineHeight: 20 },
  disabledRow: { opacity: 0.48 },
  deleteRow: { minHeight: 58, alignItems: "center", justifyContent: "center", borderRadius: radii.md, backgroundColor: colors.surface, ...getShadows(colors).card },
  deleteLabel: { color: colors.error, fontFamily: typography.family.bodySemibold, fontSize: 14, lineHeight: 20 },
  pressed: { opacity: 0.68 },
  modalOverlay: { flex: 1, padding: spacing.lg, justifyContent: "center", backgroundColor: colors.overlay },
  pickerCard: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.elevatedSurface, ...getShadows(colors).floating },
  pickerHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  pickerTitle: { color: colors.primaryText },
  pickerOptions: { gap: spacing.xs },
  pickerOption: { minHeight: 52, paddingHorizontal: spacing.sm, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  selectedPickerOption: { borderColor: colors.primaryAccent, backgroundColor: colors.accentBackground },
  pickerOptionLabel: { flex: 1, color: colors.primaryText, fontFamily: typography.family.bodySemibold, fontSize: 14, lineHeight: 20 },
});
