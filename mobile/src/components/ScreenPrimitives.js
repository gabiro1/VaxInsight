import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getShadows, layout, radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

export function ScreenHeader({ navigation, title, right, onBack, backLabel, showBack = true }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const back = showBack && (onBack || navigation.canGoBack?.() !== false);
  const stacked = right && title?.length > 14;
  return (
    <View>
      <View style={styles.header}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel || t.back}
            hitSlop={8}
            onPress={onBack || (() => navigation.goBack())}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Ionicons color={colors.icon} name="chevron-back" size={23} />
          </Pressable>
        ) : (
          <View style={styles.backButton} />
        )}
        {stacked ? (
          <View style={{ flex: 1 }} />
        ) : (
          <AppText accessibilityRole="header" style={styles.headerTitle} variant="card">
            {title}
          </AppText>
        )}
        <View style={styles.headerRight}>{right || <View style={styles.headerSpacer} />}</View>
      </View>
      {stacked && (
        <AppText accessibilityRole="header" variant="section" style={{ marginTop: spacing.sm }}>
          {title}
        </AppText>
      )}
    </View>
  );
}

export function ScreenIntro({ title, description, eyebrow, style }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <View style={[styles.intro, style]}>
      {eyebrow ? <AppText style={styles.eyebrow}>{eyebrow}</AppText> : null}
      {title ? (
        <AppText accessibilityRole="header" style={styles.introTitle} variant="title">
          {title}
        </AppText>
      ) : null}
      {description ? <AppText style={styles.description}>{description}</AppText> : null}
    </View>
  );
}

export function SurfaceCard({ children, style }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return <View style={[styles.surfaceCard, style]}>{children}</View>;
}

export function SectionLabel({ children, style }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return <AppText style={[styles.sectionLabel, style]}>{children}</AppText>;
}

export function ListRow({ icon, label, value, onPress, trailing, disabled = false, last = false }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const content = (
    <>
      {icon ? (
        <View style={styles.rowIcon}>
          <Ionicons color={disabled ? colors.mutedText : colors.icon} name={icon} size={17} />
        </View>
      ) : null}
      <AppText style={styles.rowLabel}>{label}</AppText>
      {value ? (
        <AppText numberOfLines={1} style={styles.rowValue}>
          {value}
        </AppText>
      ) : null}
      {trailing || (onPress ? <Ionicons color={colors.mutedText} name="chevron-forward" size={17} /> : null)}
    </>
  );

  if (!onPress)
    return <View style={[styles.row, last && styles.lastRow, disabled && styles.disabledRow]}>{content}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        last && styles.lastRow,
        disabled && styles.disabledRow,
        pressed && styles.pressed,
      ]}
    >
      {content}
    </Pressable>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    header: {
      minHeight: layout.touchTarget,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    backButton: {
      width: layout.touchTarget,
      height: layout.touchTarget,
      alignItems: "flex-start",
      justifyContent: "center",
    },
    headerTitle: {
      flex: 1,
      color: colors.primaryText,
      textAlign: "center",
      paddingHorizontal: spacing.sm,
    },
    headerRight: {
      minWidth: layout.touchTarget,
      minHeight: layout.touchTarget,
      alignItems: "flex-end",
      justifyContent: "center",
    },
    headerSpacer: { width: layout.touchTarget },
    intro: { gap: spacing.sm },
    eyebrow: {
      color: colors.secondaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: typography.size.supporting,
      letterSpacing: 0.7,
    },
    introTitle: { color: colors.primaryText },
    description: { color: colors.secondaryText, lineHeight: 21 },
    surfaceCard: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      ...getShadows(colors).card,
    },
    sectionLabel: {
      color: colors.mutedText,
      fontFamily: typography.family.bodySemibold,
      fontSize: typography.size.supporting,
      marginLeft: spacing.sm,
    },
    row: {
      minHeight: 58,
      paddingHorizontal: spacing.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    lastRow: { borderBottomWidth: 0 },
    rowIcon: {
      width: 30,
      height: 30,
      alignItems: "center",
      justifyContent: "center",
    },
    rowLabel: {
      flex: 1,
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: typography.size.label,
      lineHeight: 20,
    },
    rowValue: { maxWidth: 128, color: colors.mutedText, fontSize: typography.size.label, lineHeight: 20 },
    disabledRow: { opacity: 0.48 },
    pressed: { opacity: 0.68 },
  });
