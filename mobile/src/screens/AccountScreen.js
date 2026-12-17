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
import { LanguageSelector } from "../components/LanguageSelector";
import {
  PrimaryButton,
  SecondaryButton,
  TextButton,
} from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function AccountScreen({ navigation }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const { user, signOut, signOutAll } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const allLabel = language === "rw" ? "Sohoka ku bikoresho byose" : "Sign out on all devices";
  const allDescription = language === "rw"
    ? "Iki gikoresho kirasohoka ubu. Ibindi bikoresho bizongera gusaba kwinjira igihe uburenganzira bwabyo burangiye."
    : "This device will sign out now. Other devices will need to sign in again when their current access expires.";
  const styles = createStyles(colors);
  const [dialog, setDialog] = useState(null);

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.moreNavLabel} />
          <View style={styles.intro}>
            <AppText accessibilityRole="header" variant="title">
              {t.moreNavLabel}
            </AppText>
            <AppText style={styles.description}>
              {t.publicHomeDescription}
            </AppText>
          </View>
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Ionicons color={colors.orange} name="person-outline" size={25} />
            </View>
            <View style={styles.profileCopy}>
              <AppText style={styles.profileLabel}>{t.guestUser}</AppText>
              <AppText variant="card">{t.publicHomeTitle}</AppText>
              <AppText style={styles.meta}>{t.publicHomeDescription}</AppText>
            </View>
          </View>
          <PrimaryButton
            label={t.login}
            onPress={() => navigation.navigate("Login")}
          />
          <SecondaryButton
            label={t.createAccount}
            onPress={() => navigation.navigate("Register")}
          />
           <SecondaryButton
             label={t.trackNarrative}
             onPress={() => navigation.navigate("TrackNarrative")}
           />
          <SecondaryButton
            label={t.helpSupportTitle}
            onPress={() => navigation.navigate("HelpSupport")}
          />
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
              <LanguageSelector />
              </View>
            )}
            title={t.profile}
          />
          <View style={styles.intro}>
            <AppText accessibilityRole="header" variant="title">
              {t.profile}
            </AppText>
            <AppText style={styles.description}>
              {user?.full_name || user?.email}
            </AppText>
          </View>
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Ionicons color={colors.orange} name="person-outline" size={25} />
            </View>
            <View style={styles.profileCopy}>
              <AppText style={styles.profileLabel}>{t.signedInAs}</AppText>
              <AppText variant="card" numberOfLines={1}>
                {user?.full_name || user?.email}
              </AppText>
              {user?.full_name ? (
                <AppText style={styles.meta} numberOfLines={1}>
                  {user.email}
                </AppText>
              ) : null}
              <AppText style={styles.meta}>{roleLabel(user?.role, t)}</AppText>
              <AppText style={styles.meta}>
                {accountStatusLabel(user?.status, t)}
              </AppText>
            </View>
          </View>
          <SecondaryButton
            label={t.editPersonalDetails}
            onPress={() => navigation.navigate("EditPersonalDetails")}
          />

          <View style={styles.actions}>
            <AppText variant="section">{t.accountActions}</AppText>
            <SecondaryButton label={t.signOut} disabled={busy} onPress={confirmSignOut} />
            <SecondaryButton label={allLabel} loading={busy} onPress={() => setDialog("all")} />
            {error ? <AppText accessibilityRole="alert">{error}</AppText> : null}
          </View>
        </ScrollView>
        <ConfirmDialog
          visible={dialog === "all"} title={allLabel} description={allDescription}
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
          description={t.confirmSignOutDescription}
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
      flexGrow: 1,
      padding: layout.gutter,
      paddingBottom: spacing.huge + 88,
      gap: spacing.lg,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    settingsButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: { opacity: 0.64 },
    intro: { marginTop: spacing.xl },
    description: { marginTop: spacing.xs },
    profileCard: {
      padding: spacing.lg,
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
      backgroundColor: colors.orangeLight,
      alignItems: "center",
      justifyContent: "center",
    },
    profileCopy: { flex: 1, gap: spacing.xxs },
    profileLabel: { fontSize: 12 },
    meta: { fontSize: 13 },
    actions: { gap: spacing.md, paddingTop: spacing.sm },
  });
