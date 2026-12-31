import { Ionicons } from "@expo/vector-icons";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";

import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing, typography } from "../theme/tokens";
import { useMotionDisabled } from "./Motion";
import { AppText } from "./AppText";
import { PasswordField } from "./InputField";
import { DangerButton, PrimaryButton, SecondaryButton } from "./PrimaryButton";

export function ConfirmDialog({
  visible,
  title,
  description,
  cancelLabel,
  confirmLabel,
  destructive = false,
  signOut = false,
  onCancel,
  onConfirm,
  passwordLabel,
  passwordValue = "",
  onPasswordChange,
  passwordError,
  loading = false,
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const reduced = useMotionDisabled();
  const { width, height } = useWindowDimensions();
  const compact = height < 500 && width >= 480;
  const requiresPassword = Boolean(passwordLabel);
  const confirmDisabled = requiresPassword && (!passwordValue || loading);

  return (
    <Modal animationType={reduced ? "none" : "fade"} transparent visible={visible} onRequestClose={() => !loading && onCancel()}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.overlay}>
        <ScrollView
          accessibilityViewIsModal
          keyboardShouldPersistTaps="handled"
          style={styles.card}
          contentContainerStyle={{ padding: compact ? spacing.md : spacing.lg }}
        >
          {!signOut && !compact && (
            <View style={styles.iconCircle}>
              <Ionicons
                color={destructive ? colors.error : colors.secondaryText}
                name={destructive ? "warning-outline" : "help-outline"}
                size={24}
              />
            </View>
          )}
          <AppText
            accessibilityRole="header"
            variant="section"
            style={[styles.title, compact && { marginTop: 0 }]}
          >
            {title}
          </AppText>
          <AppText style={styles.description}>{description}</AppText>
          {requiresPassword ? (
            <View style={styles.passwordBlock}>
              <PasswordField
                autoCapitalize="none"
                autoComplete="current-password"
                autoCorrect={false}
                editable={!loading}
                error={passwordError}
                label={passwordLabel}
                onChangeText={onPasswordChange}
                onSubmitEditing={() => {
                  if (!confirmDisabled) onConfirm();
                }}
                returnKeyType="done"
                textContentType="password"
                value={passwordValue}
              />
            </View>
          ) : null}
          {signOut ? (
            <View style={styles.signOutActions}>
              <Pressable accessibilityRole="button" onPress={onCancel} style={styles.actionRow}>
                <AppText style={styles.actionText}>{cancelLabel}</AppText>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onConfirm} style={styles.actionRow}>
                <AppText style={[styles.actionText, { color: colors.error }]}>{confirmLabel}</AppText>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.actions, compact && { flexDirection: "row", marginTop: spacing.sm }]}>
              <View style={compact && { flex: 1 }}>
                <SecondaryButton disabled={loading} label={cancelLabel} onPress={onCancel} />
              </View>
              <View style={compact && { flex: 1 }}>
                {destructive ? (
                  <DangerButton disabled={confirmDisabled} label={confirmLabel} loading={loading} onPress={onConfirm} />
                ) : (
                  <PrimaryButton disabled={confirmDisabled} label={confirmLabel} loading={loading} onPress={onConfirm} />
                )}
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      padding: spacing.lg,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.overlay,
    },
    card: {
      width: "100%",
      maxWidth: layout.dialogWidth,
      flexGrow: 0,
      borderRadius: radii.lg,
      backgroundColor: colors.elevatedSurface,
      ...getShadows(colors).floating,
    },
    iconCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
    },
    title: { marginTop: spacing.md, color: colors.primaryText },
    description: { marginTop: spacing.xs, color: colors.secondaryText },
    passwordBlock: { marginTop: spacing.md },
    signOutActions: { marginTop: spacing.md },
    actionRow: {
      minHeight: 54,
      justifyContent: "center",
      alignItems: "center",
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    actionText: { color: colors.primaryText, fontFamily: typography.family.bodySemibold, fontSize: 15 },
    actions: { marginTop: spacing.lg, gap: spacing.sm },
  });
