import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { validateNewPassword } from "../utils/authValidation";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getErrorMessage } from "../utils/errors";
import { layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { InputField, PasswordField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import { PrimaryButton, SecondaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function EditPersonalDetailsScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { user, changePassword, updateProfile } = useAuth();
  const styles = createStyles(colors);
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  const savePersonalDetails = async () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const currentEmail = user?.email?.trim().toLowerCase() || "";
    const currentName = user?.full_name?.trim() || "";
    const emailChanged = trimmedEmail !== currentEmail;
    const fullNameChanged = trimmedName !== currentName;

    if (!trimmedName || !trimmedEmail) {
      setError(t.requiredField);
      return;
    }
    if (!emailChanged && !fullNameChanged) {
      navigation.goBack();
      return;
    }

    setError("");
    setNotice("");
    setBusy("profile");
    try {
      await updateProfile({
        ...(fullNameChanged ? { full_name: trimmedName } : {}),
        ...(emailChanged ? { email: trimmedEmail } : {}),
      });
      if (!emailChanged) navigation.goBack();
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setBusy("");
    }
  };

  const resendVerification = async () => {
    setError("");
    setNotice("");
    setBusy("verification");
    try {
      await api.resendEmailVerification(user.email);
      setNotice(t.verificationPending);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setBusy("");
    }
  };

  const savePassword = async () => {
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setError(t.requiredField);
      return;
    }
    const passwordError = validateNewPassword(newPassword, t);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError(t.passwordMismatch);
      return;
    }

    setError("");
    setNotice("");
    setBusy("password");
    try {
      await changePassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setNotice(t.passwordChanged);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setBusy("");
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.editPersonalDetails} />

          <View style={styles.intro}>
            <AppText style={styles.description}>{t.editPersonalDetailsDescription}</AppText>
          </View>

          {error ? <InlineNotice message={error} /> : null}
          {notice ? <InlineNotice message={notice} tone="success" /> : null}

          <View style={styles.form}>
            <InputField autoCapitalize="words" label={t.fullName} onChangeText={setFullName} value={fullName} />
            <InputField autoCapitalize="none" keyboardType="email-address" label={t.email} onChangeText={setEmail} value={email} />
            <PrimaryButton label={t.saveChanges} loading={busy === "profile"} onPress={savePersonalDetails} />
            {!user?.email_verified_at ? (
              <SecondaryButton label={t.resendVerification} loading={busy === "verification"} onPress={resendVerification} />
            ) : null}
          </View>

          <View style={styles.form}>
            <AppText variant="section">{t.changePassword}</AppText>
            <PasswordField label={t.currentPassword} onChangeText={setCurrentPassword} value={currentPassword} />
            <PasswordField label={t.newPassword} onChangeText={setNewPassword} value={newPassword} />
            <AppText style={styles.passwordHint}>{t.passwordHint}</AppText>
            <PasswordField label={t.confirmNewPassword} onChangeText={setConfirmNewPassword} value={confirmNewPassword} />
            <PrimaryButton label={t.saveChanges} loading={busy === "password"} onPress={savePassword} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge, gap: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  intro: { marginTop: spacing.xl, gap: spacing.xs },
  description: { color: colors.inkSecondary, lineHeight: 21 },
  form: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    gap: spacing.md,
  },
  passwordHint: { color: colors.inkSecondary, fontSize: 12, lineHeight: 18, marginTop: -spacing.xs },
});
