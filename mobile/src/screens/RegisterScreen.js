import { ConsentField } from "./PolicyScreen";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getErrorMessage } from "../utils/errors";
import { validateRegistrationForm } from "../utils/authValidation";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { InputField, PasswordField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import { PrimaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

import { adminCopy } from "../utils/adminCopy";

export function RegisterScreen({ navigation, route }) {
  const adding = route?.name === "AdminAddUser";
  const { t, language } = useLanguage();
  const c = adminCopy(language);
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { clearPendingAuthentication, register } = useAuth();
  const [emails,setEmails] = useState(false);
  const [consented, setConsented] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState({});

  const validationErrors = validateRegistrationForm(
    { fullName, email, password, confirmPassword },
    t,
  );
  const fieldError = (field) =>
    submitted || touched[field] ? validationErrors[field] : "";

  const markTouched = (field) => {
    setTouched((current) => ({ ...current, [field]: true }));
  };

  const submit = async () => {
    if (!adding && !consented) return;
    setSubmitted(true);
    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
    });
    setError("");
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    try {
      const details = {
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
        ...(!adding && emails ? {product_emails:true} : {}),
      };
      const created = await register(details);
      if (adding) {
        navigation.replace("AdminUserDetail", {
          userId: created.id,
          created: true,
        });
        return;
      }
      navigation.navigate("VerifyEmail", { email: email.trim() });
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ScreenHeader
            navigation={navigation}
            onBack={() => {
              if (!adding) clearPendingAuthentication();
              navigation.goBack();
            }}
            right={<LanguageSelector />}
            title={adding ? c.add : t.createAccountTitle}
          />
          <View style={styles.intro}>
            <AppText style={styles.description}>
              {adding ? c.hint : t.registerIntro}
            </AppText>
          </View>

          <View style={styles.form}>
            {error ? <InlineNotice message={error} /> : null}
            <InputField
              error={fieldError("fullName")}
              label={t.fullName}
              onBlur={() => markTouched("fullName")}
              onChangeText={(value) => {
                setFullName(value);
                setError("");
              }}
              placeholder="Amina Uwase"
              value={fullName}
            />
            <InputField
              autoCapitalize="none"
              autoComplete="email"
              error={fieldError("email")}
              keyboardType="email-address"
              label={t.email}
              onBlur={() => markTouched("email")}
              onChangeText={(value) => {
                setEmail(value);
                setError("");
              }}
              placeholder="Enter your email"
              textContentType="emailAddress"
              value={email}
            />
            <PasswordField
              autoComplete="new-password"
              error={fieldError("password")}
              label={t.password}
              onBlur={() => markTouched("password")}
              onChangeText={(value) => {
                setPassword(value);
                setError("");
              }}
              placeholder="••••••••"
              textContentType="newPassword"
              value={password}
            />
            <AppText style={styles.hint}>{t.passwordHint}</AppText>
            <PasswordField
              autoComplete="new-password"
              error={fieldError("confirmPassword")}
              label={t.confirmPassword}
              onBlur={() => markTouched("confirmPassword")}
              onChangeText={(value) => {
                setConfirmPassword(value);
                setError("");
              }}
              placeholder="••••••••"
              textContentType="newPassword"
              value={confirmPassword}
            />
            {!adding && (
              <ConsentField
                navigation={navigation}
                kind="account"
                checked={consented}
                onChange={setConsented}
              />
            )}
            {!adding && <TextButton label={(emails ? "✓ " : "○ ") + "Optional: email a welcome and one reminder after seven days away. Turn off in Settings."} onPress={() => setEmails(!emails)} />}
            <PrimaryButton
              disabled={!adding && !consented}
              label={adding ? c.add : t.createAccountAction}
              loading={loading}
              onPress={submit}
            />
          </View>

          {!adding && (
            <View style={styles.footer}>
              <AppText style={styles.footerText}>{t.hasAccount}</AppText>
              <TextButton
                label={t.signIn}
                onPress={() => navigation.navigate("Login")}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.creamLight },
    flex: { flex: 1 },
    scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.xxl },
    intro: { marginTop: spacing.md },
    description: { marginTop: spacing.sm, maxWidth: 360 },
    form: { gap: spacing.md, marginTop: spacing.xxl },
    hint: { marginTop: -spacing.xs, fontSize: 12 },
    footer: { alignItems: "center", marginTop: spacing.xxl, gap: spacing.xs },
    footerText: { fontSize: 13 },
  });
