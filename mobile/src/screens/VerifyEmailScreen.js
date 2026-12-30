import { track } from "../utils/usage";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { workflowError } from "../utils/errors";
import {
  validateEmailAddress,
  validateVerificationForm,
} from "../utils/authValidation";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { InputField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import {
  PrimaryButton,
  SecondaryButton,
  TextButton,
} from "../components/PrimaryButton";
import { ErrorState } from "../components/StateView";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function VerifyEmailScreen({ navigation, route }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { clearPendingAuthentication, session, verifyEmail } = useAuth();
  const [otp, setOtp] = useState(route?.params?.otp || "");
  const [email, setEmail] = useState(route?.params?.email || "");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [inactiveAccount, setInactiveAccount] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState({});

  const validationErrors = validateVerificationForm({ email, otp }, t);
  const fieldError = (field) =>
    submitted || touched[field] ? validationErrors[field] : "";

  const markTouched = (field) => {
    setTouched((current) => ({ ...current, [field]: true }));
  };

  const verify = async () => {
    setSubmitted(true);
    setTouched({ email: true, otp: true });
    setError("");
    setInactiveAccount(false);
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    try {
      const hadSession = Boolean(session);
      await verifyEmail({ email: email.trim(), otp: otp.trim() });
      track("signup_completed");
      if (hadSession) {
        clearPendingAuthentication();
        navigation.reset({ index: 0, routes: [{ name: "Home" }] });
      }
    } catch (requestError) {
      if (requestError?.status === 403) {
        setInactiveAccount(true);
        setError("");
      } else {
        setError(workflowError(requestError, t));
      }
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    const emailError = validateEmailAddress(email, t);
    setTouched((current) => ({ ...current, email: true }));
    if (emailError) {
      setError("");
      return;
    }
    setError("");
    setResending(true);
    try {
      await api.resendEmailVerification(email.trim());
      setNotice(t.verificationPending);
    } catch (requestError) {
      setError(workflowError(requestError, t));
    } finally {
      setResending(false);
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
        >
          <ScreenHeader
            navigation={navigation}
            onBack={() => {
              clearPendingAuthentication();
              navigation.goBack();
            }}
            right={<LanguageSelector />}
            title={t.verifyEmailTitle}
          />
          <View style={styles.intro}>
            <AppText style={styles.description}>{t.verifyEmailIntro}</AppText>
          </View>
          {inactiveAccount ? (
            <ErrorState
              actionLabel={t.signInAgain}
              description={t.inactiveAccountDescription}
              icon="lock-closed-outline"
              onRetry={() => navigation.replace("Login")}
              title={t.inactiveAccountTitle}
            />
          ) : (
            <View style={styles.form}>
              {error ? <InlineNotice message={error} /> : null}
              {notice ? <InlineNotice message={notice} tone="success" /> : null}
              <InputField
                autoCapitalize="none"
                error={fieldError("otp")}
                keyboardType="number-pad"
                label={t.verificationCode}
                maxLength={6}
                onBlur={() => markTouched("otp")}
                onChangeText={(value) => {
                  setOtp(value.replace(/\D/g, ""));
                  setError("");
                }}
                placeholder="123456"
                value={otp}
              />
              <PrimaryButton
                icon={
                  <Ionicons
                    color={colors.primaryButtonText}
                    name="checkmark"
                    size={18}
                  />
                }
                label={t.verifyEmail}
                loading={loading}
                onPress={verify}
              />
              <View style={styles.divider} />
              <InputField
                autoCapitalize="none"
                error={fieldError("email")}
                keyboardType="email-address"
                label={t.email}
                onBlur={() => markTouched("email")}
                onChangeText={(value) => {
                  setEmail(value);
                  setError("");
                }}
                placeholder="Enter your email"
                value={email}
              />
              <SecondaryButton
                label={t.resendVerification}
                loading={resending}
                onPress={resend}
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
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: spacing.xs,
    },
  });
