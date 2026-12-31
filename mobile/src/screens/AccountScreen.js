import { biometricCopy } from "../i18n/biometrics";
import { deviceCopy } from "../i18n/devices";
import { FingerprintSetting } from "../components/FingerprintSetting";
import { SettingsGroup, SettingsRow } from "../components/SettingsGroup";
import { Reveal } from "../components/FeedbackMotion";
import { ChatPreferences } from "../components/ChatPreferences";
import { InlineNotice } from "../components/InlineNotice";
import { guestQuestionCopy } from "../utils/guestQuestion";
import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { accountStatusLabel, getErrorMessage, roleLabel } from "../utils/errors";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { PrimaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function AccountScreen({ navigation }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const { user, signOut, signOutAll, biometricEnabled, lockSession } = useAuth();
  const bio = biometricCopy(language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const c = deviceCopy(language);
  const allLabel = c.all;
  const allDescription = c.allDescription;
  const styles = createStyles(colors);
  const [dialog, setDialog] = useState(null);

  const [privacyOpen, setPrivacyOpen] = useState(false);

  if (!user) {
    const rw = language === "rw";
    const fr = language === "fr";
    const guest = rw ? "Umushyitsi" : fr ? "Mode invité" : "Guest mode";
    const track = rw ? "Ibyo wohereje" : fr ? "Vos envois" : "Your submissions";
    const privacy = rw ? "Ibanga ry’ibiganiro" : fr ? "Confidentialité du chat" : "Chat privacy";
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <ScreenHeader navigation={navigation} title={t.profile} right={
            <Pressable accessibilityRole="button" accessibilityLabel={t.settingsPreferencesSection}
              onPress={() => navigation.navigate("GuestSettings")} style={styles.settingsButton}>
              <Ionicons color={colors.icon} name="settings-outline" size={22} />
            </Pressable>
          } />
          <Reveal style={styles.guest}>
            <View style={styles.guestIntro}>
              <View style={styles.avatar}>
                <Ionicons color={colors.primaryText} name="person-outline" size={25} />
              </View>
              <View style={styles.profileCopy}>
                <AppText variant="section">{guest}</AppText>
                <AppText variant="supporting">
                  {rw ? "Koresha kode wahawe kugira ngo urebe ibisubizo." :
                    fr ? "Utilisez votre code pour retrouver les réponses." :
                    "Use your tracking code to check for replies without signing in."}
                </AppText>
              </View>
            </View>
            <View style={styles.guestActions}>
              <View style={styles.login}>
                <PrimaryButton label={t.login} onPress={() => navigation.navigate("Login")} />
              </View>
              <TextButton label={t.createAccount} onPress={() => navigation.navigate("Register")} />
            </View>
          </Reveal>
          <SettingsGroup label={track}>
            <SettingsRow icon="document-text-outline" label={t.trackNarrative}
              onPress={() => navigation.navigate("TrackNarrative")} />
            <SettingsRow icon="chatbubbles-outline" label={guestQuestionCopy(language).track}
              onPress={() => navigation.navigate("TrackGuestQuestion")} />
          </SettingsGroup>
          <SettingsGroup label={t.settingsPreferencesSection}>
            <SettingsRow icon="mail-outline" label={rw ? "Amamenyesha kuri imeli" : fr ? "Notifications par courriel" : "Email notifications"}
              onPress={() => navigation.navigate("GuestNotifications")} />
            <SettingsRow icon="lock-closed-outline" label={privacy} expanded={privacyOpen}
              trailing={privacyOpen ? "chevron-up" : "chevron-down"} onPress={() => setPrivacyOpen(open => !open)} />
            {privacyOpen && <ChatPreferences guest embedded navigation={navigation} />}
            <SettingsRow icon="help-circle-outline" label={t.helpSupportTitle}
              onPress={() => navigation.navigate("HelpSupport")} />
          </SettingsGroup>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const confirmSignOut = () => {
    setDialog("signOut");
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
            right={(
              <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.accountSettings}
                hitSlop={8}
                onPress={() => navigation.navigate("Settings")}
                style={({ pressed }) => [
                  styles.settingsButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  color={colors.icon}
                  name="settings-outline"
                  size={21}
                />
              </Pressable>
              </View>
            )}
            title={t.profile}
          />
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Ionicons color={colors.secondaryText} name="person-outline" size={25} />
            </View>
            <View style={styles.profileCopy}>
              <AppText variant="card">
                {user?.full_name || user?.email}
              </AppText>
              {user?.full_name ? (
                <AppText style={styles.meta}>
                  {user.email}
                </AppText>
              ) : null}
              <AppText style={styles.meta}>{t.role} · {roleLabel(user?.role, t)}</AppText>
              <AppText style={styles.meta}>
                {t.status} · {accountStatusLabel(user?.status, t)}
              </AppText>
            </View>
          </View>
          <SettingsGroup>
            <SettingsRow icon="create-outline" label={t.editPersonalDetails}
              onPress={() => navigation.navigate("EditPersonalDetails")} />
          </SettingsGroup>
          <SettingsGroup label={c.security}>
            <FingerprintSetting busy={busy} setBusy={setBusy} setError={setError} />
            {biometricEnabled && (
              <SettingsRow icon="lock-closed-outline" label={bio.lock} disabled={busy}
                onPress={() => { if (!lockSession()) setError(bio.failed); }} />
            )}
            <SettingsRow icon="desktop-outline" label={c.title} disabled={busy}
              onPress={() => navigation.navigate("DeviceManagement")} />
            <SettingsRow icon="log-out-outline" label={t.signOut} disabled={busy}
              trailing={null} onPress={confirmSignOut} />
            <SettingsRow icon="power-outline" label={busy ? t.loading : allLabel}
              destructive disabled={busy} trailing={null} onPress={() => setDialog("all")} />
          </SettingsGroup>
          {error ? <InlineNotice message={error} /> : null}
        </ScrollView>
        <ConfirmDialog
          destructive visible={dialog === "all"} title={c.allTitle} description={allDescription}
          cancelLabel={t.cancel} confirmLabel={allLabel} onCancel={() => setDialog(null)}
          onConfirm={async () => {
            if (pending.current) return;
            pending.current = true;
            setBusy(true);
            setError("");
            setDialog(null);
            try { await signOutAll(); }
            catch (e) { setError(getErrorMessage(e, t)); }
            finally { pending.current = false; setBusy(false); }
          }}
        />
        <ConfirmDialog
          cancelLabel={t.cancel}
          confirmLabel={t.signOut}
          description={biometricEnabled ? bio.logout : t.confirmSignOutDescription}
          onCancel={() => setDialog(null)}
          onConfirm={async () => {
            setDialog(null);
            await signOut();
          }}
          title={t.confirmSignOutTitle}
          visible={dialog === "signOut"}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.creamLight },
    flex: { flex: 1 },
    scroll: {
      flexGrow: 1, width: "100%", maxWidth: layout.maxContentWidth, alignSelf: "center",
      padding: layout.gutter,
      paddingBottom: spacing.xl,
      gap: spacing.lg,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    settingsButton: {
      width: 48,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: { opacity: 0.64 },
    profileCard: {
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      flexDirection: "row",
      gap: spacing.md,
      ...getShadows(colors).card,
    },
    avatar: {
      width: 50,
      height: 50,
      borderRadius: 25,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },
    profileCopy: { flex: 1, gap: spacing.xxs },
    guest: { gap: spacing.md, backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md },
    guestIntro: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    guestActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: spacing.md },
    login: { flexGrow: 1, flexBasis: 104 },

    meta: { fontSize: 14, lineHeight: 20 },

  });
