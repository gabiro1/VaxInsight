import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { biometricCopy } from "../i18n/biometrics";
import { loginCodeCopy } from "../i18n/loginCode";
import { getErrorMessage } from "../utils/errors";
import { validateEmailAddress, validateLoginForm } from "../utils/authValidation";
import {
  getLoginCodeErrorMessage,
  LOGIN_CODE_RESEND_SECONDS,
  normalizeCodeInput,
  REMEMBERED_EMAIL_KEY,
} from "../utils/loginCode";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout, spacing, typography } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { InputField, PasswordField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import {
  PrimaryButton,
  SecondaryButton,
  TextButton,
} from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function LoginScreen({ navigation, route }) {
  const { t, language } = useLanguage();
  const bio = biometricCopy(language);
  const lc = loginCodeCopy(language);
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const {
    clearPendingAuthentication,
    signIn,
    signInWithCode,
    biometricEnabled,
    unlockSession,
    probeBiometrics,
  } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState("password");
  const [rememberEmail, setRememberEmail] = useState(true);
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [codeFieldError, setCodeFieldError] = useState("");
  const [codeLoading, setCodeLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    route?.params?.registered ? t.accountCreatedDescription : "",
  );
  const [unlocking, setUnlocking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState({});

  const validationErrors = validateLoginForm({ email, password }, t);
  const fieldError = (field) =>
    submitted || touched[field] ? validationErrors[field] : "";

  const markTouched = (field) => {
    setTouched((current) => ({ ...current, [field]: true }));
  };

  useEffect(() => {
    if (route?.params?.registered) {
      navigation.setParams({ registered: undefined });
    }
  }, [navigation, route?.params?.registered]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(REMEMBERED_EMAIL_KEY)
      .then((stored) => {
        if (active && stored) setEmail(stored);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return undefined;
    const timer = setTimeout(() => setResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const persistEmailPreference = async (value) => {
    try {
      if (rememberEmail) {
        await AsyncStorage.setItem(REMEMBERED_EMAIL_KEY, value.trim().toLowerCase());
      } else {
        await AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch {
      // Remembering an email is a convenience; never block sign-in on storage errors.
    }
  };

  const toggleRememberEmail = () => {
    const next = !rememberEmail;
    setRememberEmail(next);
    if (next) {
      if (email.trim()) persistEmailPreference(email);
    } else {
      AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY).catch(() => {});
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setCode("");
    setCodeFieldError("");
    setCodeSent(false);
    setResendSeconds(0);
    setSubmitted(false);
  };

  const submit = async () => {
    setSubmitted(true);
    setTouched({ email: true, password: true });
    setError("");
    setNotice("");
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    try {
      await persistEmailPreference(email);
      await signIn({ email: email.trim(), password });
    } catch (requestError) {
      setError(getErrorMessage(requestError, t, "login"));
    } finally {
      setLoading(false);
    }
  };

  const requestCode = async () => {
    setError("");
    setNotice("");
    setCodeFieldError("");
    const emailError = validateEmailAddress(email, t);
    if (emailError) {
      setSubmitted(true);
      setTouched({ email: true });
      setError(emailError);
      return;
    }

    setCodeLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await api.requestLoginCode(normalizedEmail);
      await persistEmailPreference(normalizedEmail);
      setCodeSent(true);
      setCode("");
      setResendSeconds(LOGIN_CODE_RESEND_SECONDS);
      setNotice(lc.codeSentNotice);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setCodeLoading(false);
    }
  };

  const submitCode = async () => {
    setSubmitted(true);
    setTouched({ email: true });
    setError("");
    setNotice("");
    setCodeFieldError("");

    const emailError = validateEmailAddress(email, t);
    if (emailError) {
      setError(emailError);
      return;
    }
    const normalizedCode = normalizeCodeInput(code);
    if (!/^\d{6}$/.test(normalizedCode)) {
      setCodeFieldError(
        normalizedCode ? t.verificationCodeInvalid : t.verificationCodeRequired,
      );
      return;
    }

    setLoading(true);
    try {
      await persistEmailPreference(email);
      await signInWithCode({ email: email.trim(), code: normalizedCode });
    } catch (requestError) {
      setError(getLoginCodeErrorMessage(requestError, t, lc));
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
              clearPendingAuthentication();
              if (navigation.canGoBack()) navigation.goBack();
              else navigation.replace("Home");
            }}
            right={<LanguageSelector />}
            title={t.welcomeBack}
          />
          <View style={styles.intro}>
            <AppText style={styles.description}>{t.signInIntro}</AppText>
          </View>

          <View style={styles.form}>
            {notice ? <InlineNotice message={notice} tone="success" /> : null}
            {error ? <InlineNotice message={error} /> : null}
            {error &&
            mode === "password" &&
            ![
              bio.notLinked,
              bio.notRecognized,
              bio.unavailable,
              bio.failed,
              bio.expired,
            ].includes(error) &&
            email.trim() ? (
              <TextButton
                label={t.verifyEmail}
                onPress={() =>
                  navigation.navigate("VerifyEmail", { email: email.trim() })
                }
              />
            ) : null}
            <InputField
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              label={t.email}
              error={fieldError("email")}
              onBlur={() => markTouched("email")}
              onChangeText={(value) => {
                setEmail(value);
                setError("");
                if (codeSent) {
                  setCodeSent(false);
                  setCode("");
                  setNotice("");
                }
              }}
              placeholder="Enter your email"
              textContentType="emailAddress"
              value={email}
            />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={lc.rememberEmail}
              accessibilityState={{ checked: rememberEmail }}
              onPress={toggleRememberEmail}
              style={({ pressed }) => [styles.rememberRow, pressed && styles.pressed]}
            >
              <Ionicons
                color={rememberEmail ? colors.primaryAccent : colors.mutedText}
                name={rememberEmail ? "checkbox" : "square-outline"}
                size={22}
              />
              <AppText style={styles.rememberLabel}>{lc.rememberEmail}</AppText>
            </Pressable>

            {mode === "password" ? (
              <>
                <PasswordField
                  autoComplete="password"
                  error={fieldError("password")}
                  label={t.password}
                  onBlur={() => markTouched("password")}
                  onChangeText={(value) => {
                    setPassword(value);
                    setError("");
                  }}
                  placeholder="••••••••"
                  textContentType="password"
                  value={password}
                />
                <View style={styles.forgotRow}>
                  <TextButton
                    label={t.forgotPassword}
                    onPress={() => navigation.navigate("PasswordReset")}
                  />
                </View>
                <PrimaryButton
                  label={t.signInAction}
                  loading={loading}
                  disabled={unlocking || codeLoading}
                  onPress={submit}
                />
              </>
            ) : (
              <>
                <AppText style={styles.codeHint}>
                  {codeSent ? lc.codeHint : lc.codeIntro}
                </AppText>
                {codeSent ? (
                  <InputField
                    autoComplete="one-time-code"
                    keyboardType="number-pad"
                    label={lc.codeLabel}
                    error={codeFieldError}
                    maxLength={6}
                    onChangeText={(value) => {
                      setCode(normalizeCodeInput(value));
                      setCodeFieldError("");
                      setError("");
                    }}
                    placeholder="000000"
                    textContentType="oneTimeCode"
                    value={code}
                  />
                ) : null}
                <PrimaryButton
                  label={codeSent ? lc.signInWithCode : lc.sendCode}
                  loading={codeSent ? loading : codeLoading}
                  disabled={unlocking || (codeSent ? codeLoading : loading)}
                  onPress={codeSent ? submitCode : requestCode}
                />
                {codeSent ? (
                  <SecondaryButton
                    label={
                      resendSeconds > 0
                        ? lc.resendIn(resendSeconds)
                        : lc.resendCode
                    }
                    disabled={codeLoading || loading || resendSeconds > 0}
                    loading={codeLoading}
                    onPress={requestCode}
                  />
                ) : null}
              </>
            )}

            <View style={styles.switchBlock}>
              <TextButton
                label={mode === "password" ? lc.useCode : lc.usePassword}
                onPress={() =>
                  switchMode(mode === "password" ? "code" : "password")
                }
              />
              {mode === "password" ? (
                <AppText style={styles.codeHint}>{lc.noFingerprintHint}</AppText>
              ) : null}
            </View>

            <SecondaryButton
              label={bio.unlock}
              loading={unlocking}
              disabled={loading || codeLoading}
              icon={
                <Ionicons
                  name="finger-print-outline"
                  size={22}
                  color={colors.icon}
                />
              }
              onPress={async () => {
                setError("");
                setNotice("");
                setUnlocking(true);
                try {
                  if (biometricEnabled) {
                    if (!(await unlockSession(bio.unlock)))
                      setError(bio.expired);
                    return;
                  }
                  const result = await probeBiometrics(bio.unlock);
                  if (result === "notLinked") setError(bio.notLinked);
                  else if (result === "unavailable") setError(bio.unavailable);
                  else setError(bio.notRecognized);
                } catch {
                  setError(bio.notRecognized);
                } finally {
                  setUnlocking(false);
                }
              }}
            />
          </View>

          <View style={styles.footer}>
            <AppText style={styles.footerText}>{t.noAccount}</AppText>
            <TextButton
              label={t.registerAction}
              onPress={() => navigation.navigate("Register")}
            />
          </View>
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
    description: { marginTop: spacing.sm, maxWidth: 340 },
    form: { gap: spacing.md, marginTop: spacing.xxl },
    forgotRow: { alignItems: "flex-end", marginTop: -spacing.xs },
    rememberRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: layout.touchTarget,
      marginTop: -spacing.xs,
    },
    rememberLabel: {
      flex: 1,
      color: colors.secondaryText,
      fontFamily: typography.family.body,
      fontSize: 14,
      lineHeight: 20,
    },
    codeHint: {
      color: colors.secondaryText,
      fontFamily: typography.family.body,
      fontSize: 13,
      lineHeight: 19,
    },
    switchBlock: { alignItems: "center", gap: spacing.xs },
    pressed: { opacity: 0.68 },
    footer: {
      alignItems: "center",
      marginTop: "auto",
      paddingTop: spacing.xxl,
      gap: spacing.xs,
    },
    footerText: { fontSize: 13 },
  });
