import { EmailChoice } from "../components/EmailChoice";
import { UsageSettings } from "../components/Usage";
import { useMotionDisabled } from "../components/Motion";
import { ChatPreferences } from "../components/ChatPreferences";
import { FingerprintSetting } from "../components/FingerprintSetting";
import { SettingsGroup, SettingsRow } from "../components/SettingsGroup";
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

function SettingsPicker({ visible, title, options, selected, onClose, onSelect }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const reduced = useMotionDisabled();
  const { t } = useLanguage();
  return (
    <Modal animationType={reduced ? "none" : "fade"} transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View accessibilityViewIsModal style={styles.pickerCard}>
          <View style={styles.pickerHeader}>
            <AppText variant="section" style={styles.pickerTitle}>{title}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel={t.close} style={styles.close} onPress={onClose} hitSlop={8}>
              <Ionicons color={colors.icon} name="close" size={22} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.pickerOptions}>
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
                  <Ionicons color={colors.icon} name={option.icon} size={20} />
                  <AppText style={styles.pickerOptionLabel}>{option.label}</AppText>
                  <Ionicons color={isSelected ? colors.accentText : colors.mutedText} name={isSelected ? "checkmark-circle" : "ellipse-outline"} size={21} />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function SettingsScreen({ navigation }) {
  const { language, setLanguage, t } = useLanguage();
  const { colors, preference: appearancePreference, setPreference: setAppearancePreference } = useTheme();
  const { preference: textSizePreference, setPreference: setTextSizePreference } = useFontSize();
  const { user, deleteAccount } = useAuth();
  const styles = createStyles(colors);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [picker, setPicker] = useState(null);
  const [notice, setNotice] = useState("");

  const closeDeleteDialog = () => {
    if (busy) return;
    setConfirmDelete(false);
    setDeletePassword("");
    setDeleteError("");
  };

  const deleteMyAccount = async () => {
    if (!deletePassword || busy) return;
    setDeleteError("");
    setBusy(true);
    try {
      await deleteAccount(deletePassword);
      setDeletePassword("");
      setConfirmDelete(false);
    } catch (requestError) {
      setDeleteError(getErrorMessage(requestError, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ScreenHeader navigation={navigation} title={user ? t.accountSettings : t.settingsPreferencesSection} />

        <AppText style={styles.description}>{t.settingsDescription}</AppText>
        {error ? <InlineNotice message={error} /> : null}
        {notice ? <InlineNotice message={notice} tone="success" /> : null}

        {user && <SettingsGroup label={t.settingsAccountSection}>
          <SettingsRow icon="person-outline" label={t.profile} onPress={() => navigation.navigate("Account")} />
          <SettingsRow icon="bulb-outline" label="Idea board" onPress={() => navigation.navigate("Ideas")} />
          <FingerprintSetting busy={busy} setBusy={setBusy} setError={setError} />
        </SettingsGroup>}

        {user && <ChatPreferences />}
        {user && <EmailChoice />}
        <UsageSettings />

        <SettingsGroup label={user ? t.settingsPreferencesSection : undefined}>
          <SettingsRow icon="notifications-outline" label={t.notifications} onPress={() => user ? navigation.navigate("NotificationSettings") : navigation.navigate("GuestNotifications")} />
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
          <SettingsRow icon="shield-checkmark-outline" label={t.privacyPolicy} onPress={() => navigation.navigate("Policy", { section: "privacy" })} />
          <SettingsRow icon="document-text-outline" label="Terms and conditions" onPress={() => navigation.navigate("Policy", { section: "terms" })} />
          <SettingsRow icon="phone-portrait-outline" label="Cookie and storage policy" onPress={() => navigation.navigate("Policy", { section: "cookies" })} />
          <SettingsRow icon="business-outline" label="Business details" onPress={() => navigation.navigate("Policy", { section: "business" })} />
        </SettingsGroup>

        {user && <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.deleteAccount}
          onPress={() => {
            setDeletePassword("");
            setDeleteError("");
            setConfirmDelete(true);
          }}
          style={({ pressed }) => [styles.deleteRow, pressed && styles.pressed]}
        >
          <AppText style={styles.deleteLabel}>{t.deleteAccount}</AppText>
        </Pressable>}
      </ScrollView>
      {user && <ConfirmDialog
        cancelLabel={t.cancel}
        confirmLabel={t.deleteAccount}
        description={t.confirmDeleteAccountDescription}
        destructive
        loading={busy}
        onCancel={closeDeleteDialog}
        onConfirm={deleteMyAccount}
        onPasswordChange={(value) => {
          setDeletePassword(value);
          setDeleteError("");
        }}
        passwordError={deleteError}
        passwordLabel={t.currentPassword}
        passwordValue={deletePassword}
        title={t.confirmDeleteAccountTitle}
        visible={confirmDelete}
      />}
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
  deleteRow: { minHeight: 58, alignItems: "center", justifyContent: "center", borderRadius: radii.md, backgroundColor: colors.surface, ...getShadows(colors).card },
  deleteLabel: { color: colors.error, fontFamily: typography.family.bodySemibold, fontSize: 14, lineHeight: 20 },
  pressed: { opacity: 0.68 },
  modalOverlay: { flex: 1, padding: spacing.lg, justifyContent: "center", backgroundColor: colors.overlay },
  close: { width: layout.touchTarget, height: layout.touchTarget, alignItems: "center", justifyContent: "center" },
  pickerCard: { maxHeight: "100%", width: "100%", maxWidth: layout.dialogWidth, alignSelf: "center", padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.elevatedSurface, ...getShadows(colors).floating },
  pickerHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  pickerTitle: { flex: 1, color: colors.primaryText },
  pickerOptions: { gap: spacing.xs },
  pickerOption: { minHeight: 52, paddingHorizontal: spacing.sm, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  selectedPickerOption: { borderColor: colors.inputBorder, backgroundColor: colors.surfaceSecondary },
  pickerOptionLabel: { flex: 1, color: colors.primaryText, fontFamily: typography.family.bodySemibold, fontSize: 14, lineHeight: 20 },
});
