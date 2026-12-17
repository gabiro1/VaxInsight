import { Platform, StyleSheet, Text } from "react-native";

import { useFontSize } from "../context/FontSizeContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { typography } from "../theme/tokens";
import { sanitizeDisplayChildren } from "../utils/text";

const createVariants = (colors) => ({
  display: {
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    lineHeight: typography.lineHeight.display,
    color: colors.inverseText,
  },
  title: {
    fontFamily: typography.family.display,
    fontSize: typography.size.title,
    lineHeight: typography.lineHeight.title,
    color: colors.primaryText,
  },
  section: {
    fontFamily: typography.family.heading,
    fontSize: typography.size.section,
    lineHeight: typography.lineHeight.section,
    color: colors.primaryText,
  },
  card: {
    fontFamily: typography.family.heading,
    fontSize: typography.size.card,
    lineHeight: 23,
    color: colors.primaryText,
  },
  body: {
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
    color: colors.secondaryText,
  },
  label: {
    fontFamily: typography.family.bodySemibold,
    fontSize: typography.size.label,
    lineHeight: 19,
    color: colors.primaryText,
  },
  supporting: {
    fontFamily: typography.family.body,
    fontSize: typography.size.supporting,
    lineHeight: typography.lineHeight.supporting,
    color: colors.mutedText,
  },
  rtl: {
    writingDirection: "rtl",
    textAlign: "right",
  },
  systemScript: {
    fontFamily: Platform.select({ android: "sans", ios: "System" }),
  },
});

export function AppText({ variant = "body", style, children, ...props }) {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const { fontScale } = useFontSize();
  const variants = createVariants(colors);
  const usesSystemScript = language === "ar" || language === "am";
  const textStyle = scaleTextStyle(
    [
      variants[variant],
      usesSystemScript && variants.systemScript,
      language === "ar" && variants.rtl,
      style,
    ],
    fontScale,
  );
  return (
    <Text
      allowFontScaling
      style={textStyle}
      {...props}
    >
      {sanitizeDisplayChildren(children)}
    </Text>
  );
}

function scaleTextStyle(style, fontScale) {
  const flattenedStyle = StyleSheet.flatten(style);
  if (!flattenedStyle || fontScale === 1) return flattenedStyle;

  return {
    ...flattenedStyle,
    ...(typeof flattenedStyle.fontSize === "number"
      ? { fontSize: flattenedStyle.fontSize * fontScale }
      : {}),
    ...(typeof flattenedStyle.lineHeight === "number"
      ? { lineHeight: flattenedStyle.lineHeight * fontScale }
      : {}),
  };
}
