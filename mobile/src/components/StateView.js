import { ErrorShake } from "./FeedbackMotion";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout, spacing } from "../theme/tokens";
import { AppText } from "./AppText";
import { Skeleton } from "./Skeleton";
import { PrimaryButton } from "./PrimaryButton";

export function FullScreenLoader({ label, variant = "list" }) {
  return (
    <Skeleton
      fullScreen
      label={label}
      variant={variant}
      count={variant === "list" ? 4 : 2}
    />
  );
}

export function EmptyState({
  title,
  description,
  icon = "file-tray-outline",
  compact = false,
}) {
  const { colors } = useTheme();
  if (compact) {
    const styles = createStyles(colors);
    return (
      <View style={styles.compactState}>
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={styles.art}
        >
          <View style={styles.halo} />
          <Ionicons name={icon} size={36} color={colors.icon} />

          <View style={styles.dot} />
        </View>
        <AppText variant="card" style={styles.compactTitle}>
          {title}
        </AppText>
        <AppText style={styles.compactHint}>{description}</AppText>
      </View>
    );
  }
  return <StateView description={description} icon={icon} title={title} />;
}

export function ErrorState({
  title,
  description,
  actionLabel,
  onRetry,
  icon = "alert-circle-outline",
}) {
  const { t } = useLanguage();
  const heading =
    !title || title === t.genericError || title === description
      ? t.pageLoadError
      : title;
  return (
    <StateView
      failed
      actionLabel={actionLabel}
      description={description || t.genericError}
      icon={description === t.networkError ? "cloud-offline-outline" : icon}
      onRetry={onRetry}
      title={heading}
    />
  );
}

export function OfflineState({ title, description, actionLabel, onRetry }) {
  return (
    <StateView
      actionLabel={actionLabel}
      description={description}
      icon="cloud-offline-outline"
      onRetry={onRetry}
      title={title}
    />
  );
}

function StateView({ failed, title, description, icon, actionLabel, onRetry }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <ErrorShake
      error={failed && (description || title)}
      accessibilityRole="alert"
      style={styles.state}
    >
      <View style={styles.iconCircle}>
        <Ionicons color={colors.secondaryText} name={icon} size={26} />
      </View>
      <AppText
        accessibilityRole="header"
        variant="section"
        style={styles.title}
      >
        {title}
      </AppText>
      {description ? (
        <AppText style={styles.description}>{description}</AppText>
      ) : null}
      {actionLabel && onRetry ? (
        <PrimaryButton label={actionLabel} onPress={onRetry} />
      ) : null}
    </ErrorShake>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    compactState: {
      alignItems: "center",
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
    },

    art: {
      width: 96,
      height: 72,
      alignItems: "center",
      justifyContent: "center",
    },

    halo: {
      position: "absolute",
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: colors.surfaceSecondary,
    },

    dot: {
      position: "absolute",
      left: 9,
      bottom: 17,
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.primaryAccent,
    },

    compactTitle: {
      textAlign: "center",
      color: colors.primaryText,
      marginTop: spacing.sm,
    },

    compactHint: {
      textAlign: "center",
      maxWidth: 265,
      marginTop: spacing.xxs,
      fontSize: 14,
      lineHeight: 20,
      color: colors.secondaryText,
    },

    state: {
      alignItems: "center",
      justifyContent: "center",
      padding: layout.gutter,
      minHeight: 240,
    },

    iconCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },

    title: {
      textAlign: "center",
      marginTop: spacing.md,
    },

    description: {
      textAlign: "center",
      maxWidth: 340,
      fontSize: 15,
      lineHeight: 23,
      color: colors.secondaryText,
      marginTop: spacing.xs,
      marginBottom: spacing.lg,
    },
  });
