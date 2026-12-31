import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SUPPORT_EMAIL } from "../config";
import { biometricCopy } from "../i18n/biometrics";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { roleLabel } from "../utils/errors";
import {
  getShadows,
  layout,
  radii,
  spacing,
  typography,
} from "../theme/tokens";
import { AppText } from "./AppText";
import { ConfirmDialog } from "./ConfirmDialog";

function MenuItem({ icon, label, onPress, destructive = false }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}
    >
      <Ionicons
        color={destructive ? colors.error : colors.icon}
        name={icon}
        size={19}
      />
      <AppText
        style={[styles.menuLabel, destructive && styles.destructiveLabel]}
      >
        {label}
      </AppText>
      {!destructive ? (
        <Ionicons color={colors.mutedText} name="chevron-forward" size={17} />
      ) : null}
    </Pressable>
  );
}

function AboutModal({ visible, onClose }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.aboutOverlay}>
        <View accessibilityViewIsModal style={styles.aboutCard}>
          <View style={styles.aboutHeader}>
            <AppText
              accessibilityRole="header"
              variant="section"
              style={styles.aboutTitle}
            >
              {t.aboutVaxInfoTitle}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.close}
              hitSlop={8}
              onPress={onClose}
            >
              <Ionicons color={colors.icon} name="close" size={22} />
            </Pressable>
          </View>
          <AppText style={styles.aboutDescription}>
            {t.aboutVaxInfoDescription}
          </AppText>
        </View>
      </View>
    </Modal>
  );
}

export function ProfileMenu({ visible, navigation, user, onClose }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const { signOut, biometricEnabled } = useAuth();
  const insets = useSafeAreaInsets();
  const styles = createStyles(colors);
  const [aboutVisible, setAboutVisible] = useState(false);
  const [logoutPrompt, setLogoutPrompt] = useState(false);

  const navigate = (routeName) => {
    onClose();
    navigation.navigate(routeName);
  };

  const canViewNarratives = [
    "community_member",
    "chw",
    "administrator",
  ].includes(user?.role);
  const canViewQuestions = ["community_member", "chw", "reviewer"].includes(
    user?.role,
  );

  return (
    <>
      <Modal
        animationType="fade"
        transparent
        visible={visible && !logoutPrompt}
        onRequestClose={onClose}
      >
        <View style={styles.overlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.close}
            onPress={onClose}
            style={styles.backdrop}
          />
          <View
            style={[styles.menuCard, { marginTop: insets.top + spacing.xl }]}
          >
            <View style={styles.menuHeader}>
              <View style={styles.avatar}>
                <Ionicons
                  color={colors.icon}
                  name="person-outline"
                  size={21}
                />
              </View>
              <View style={styles.headerCopy}>
                <AppText
                  variant="card"
                  numberOfLines={1}
                  style={styles.headerName}
                >
                  {user ? user.full_name || user.email : t.guestUser}
                </AppText>
                <AppText style={styles.headerMeta} numberOfLines={1}>
                  {user ? roleLabel(user.role, t) : t.publicHomeDescription}
                </AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.close}
                hitSlop={8}
                onPress={onClose}
              >
                <Ionicons color={colors.icon} name="close" size={21} />
              </Pressable>
            </View>

            <View style={styles.menuList}>
              {user ? (
                <>
                  <MenuItem
                    icon="grid-outline"
                    label={t.personalDashboard}
                    onPress={() => navigate("Home")}
                  />
                  {canViewQuestions ? (
                    <MenuItem
                      icon="help-circle-outline"
                      label={t.myQuestions}
                      onPress={() => navigate("QuestionList")}
                    />
                  ) : null}
                  {canViewNarratives ? (
                    <MenuItem
                      icon="document-text-outline"
                      label={t.myNarratives}
                      onPress={() => navigate("NarrativeList")}
                    />
                  ) : null}
                  {user.role === "reviewer" ? (
                    <MenuItem
                      icon="clipboard-outline"
                      label={t.assignments}
                      onPress={() => navigate("ReviewQueue")}
                    />
                  ) : null}
                  <MenuItem
                    icon="person-outline"
                    label={t.profile}
                    onPress={() => navigate("Account")}
                  />
                  <MenuItem
                    icon="settings-outline"
                    label={t.accountSettings}
                    onPress={() => navigate("Settings")}
                  />
                </>
              ) : (
                <MenuItem
                  icon="log-in-outline"
                  label={t.login}
                  onPress={() => navigate("Login")}
                />
              )}
              <MenuItem
                icon="information-circle-outline"
                label={t.aboutVaxInfoTitle}
                onPress={() => setAboutVisible(true)}
              />
              {SUPPORT_EMAIL ? (
                <MenuItem
                  icon="help-circle-outline"
                  label={t.helpSupportTitle}
                  onPress={() => navigate("HelpSupport")}
                />
              ) : null}
              {user ? (
                <MenuItem
                  destructive
                  icon="log-out-outline"
                  label={t.signOut}
                  onPress={() => setLogoutPrompt(true)}
                />
              ) : null}
              <MenuItem
                icon="close-circle-outline"
                label={t.close}
                onPress={onClose}
              />
            </View>
          </View>
        </View>
      </Modal>
      <AboutModal
        onClose={() => setAboutVisible(false)}
        visible={aboutVisible}
      />
      <ConfirmDialog
        signOut
        cancelLabel={t.cancel}
        confirmLabel={t.signOut}
        description={biometricEnabled ? biometricCopy(language).logout : t.confirmSignOutDescription}
        onCancel={() => setLogoutPrompt(false)}
        onConfirm={async () => {
          setLogoutPrompt(false);
          onClose();
          await signOut();
        }}
        title={t.confirmSignOutTitle}
        visible={logoutPrompt}
      />
    </>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      alignItems: "flex-end",
      backgroundColor: colors.overlay,
      paddingHorizontal: layout.gutter,
    },
    backdrop: { ...StyleSheet.absoluteFill },
    menuCard: {
      width: "100%",
      maxWidth: 380,
      padding: spacing.sm,
      borderRadius: radii.lg,
      backgroundColor: colors.elevatedSurface,
      ...getShadows(colors).floating,
    },
    menuHeader: {
      padding: spacing.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    avatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
    },
    headerCopy: { flex: 1, gap: spacing.xxs },
    headerName: { color: colors.primaryText },
    headerMeta: { color: colors.secondaryText, fontSize: 12 },
    menuList: { gap: spacing.xxs, paddingTop: spacing.xs },
    menuItem: {
      minHeight: 48,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    menuLabel: {
      flex: 1,
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 14,
    },
    destructiveLabel: { color: colors.error },
    pressed: { backgroundColor: colors.surfaceSecondary, opacity: 0.78 },
    aboutOverlay: {
      flex: 1,
      padding: layout.gutter,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.overlay,
    },
    aboutCard: {
      width: "100%",
      maxWidth: 420,
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.elevatedSurface,
      ...getShadows(colors).floating,
    },
    aboutHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    aboutTitle: { color: colors.primaryText },
    aboutDescription: {
      marginTop: spacing.md,
      color: colors.secondaryText,
      lineHeight: 23,
    },
  });
