import { Platform } from "react-native";

const lightTheme = {
  background: "#F3EEE3",
  surface: "#FFFFFF",
  surfaceSecondary: "#F9F6F0",
  elevatedSurface: "#FFFFFF",
  primaryText: "#111111",
  secondaryText: "#55514B",
  mutedText: "#635D54",
  border: "#E5DED3",
  divider: "#E5DED3",
  accentText: "#A6370D", statusText: "#FFFFFF",
  primaryAccent: "#D9541E",
  accentBackground: "#F8E4DA",
  primaryButtonText: "#111111",
  inverseText: "#FFFFFF",
  inputBackground: "#FFFFFF",
  inputBorder: "#898178",
  success: "#256548",
  warning: "#8A5A10",
  error: "#B13A2D",
  information: "#346B9A",
  icon: "#111111",
  navigationBackground: "#FFFFFF",
  overlay: "rgba(17, 17, 17, 0.62)",
  workspaceSurface: "#111111",
  workspaceText: "#FFFFFF",
  workspaceSecondary: "rgba(255,255,255,0.74)",
  successBackground: "#E4F1EA",
  warningBackground: "#F6EDD6",
  errorBackground: "#F9E5E1",
  whiteScrim: "rgba(255, 255, 255, 0.18)",
};

const darkTheme = {
  background: "#111111",
  surface: "#1D1D1D",
  surfaceSecondary: "#202020",
  elevatedSurface: "#242424",
  primaryText: "#F3EEE3",
  secondaryText: "#B8B1A6",
  mutedText: "#A8A094",
  border: "#343434",
  divider: "#343434",
  accentText: "#FF905D", statusText: "#111111",
  primaryAccent: "#D9541E",
  accentBackground: "#382219",
  primaryButtonText: "#111111",
  inverseText: "#F3EEE3",
  inputBackground: "#1D1D1D",
  inputBorder: "#78736D",
  success: "#72C49A",
  warning: "#E1B45C",
  error: "#F08A7E",
  information: "#79B4E5",
  icon: "#F3EEE3",
  navigationBackground: "#1D1D1D",
  overlay: "rgba(0, 0, 0, 0.72)",
  workspaceSurface: "#242424",
  workspaceText: "#F3EEE3",
  workspaceSecondary: "#B8B1A6",
  successBackground: "#183426",
  warningBackground: "#3A2F18",
  errorBackground: "#3A1F1C",
  whiteScrim: "rgba(255, 255, 255, 0.14)",
};

function withLegacyAliases(theme) {
  return {
    ...theme,
    cream: theme.surfaceSecondary,
    creamLight: theme.background,
    ink: theme.primaryText,
    inkSecondary: theme.secondaryText,
    white: theme.surface,
    orange: theme.primaryAccent,
    orangeLight: theme.accentBackground,
    muted: theme.mutedText,
    scrim: theme.overlay,
  };
}

export const themes = {
  light: withLegacyAliases(lightTheme),
  dark: withLegacyAliases(darkTheme),
};

export const colors = themes.light;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  huge: 64,
};

export const radii = {
  sm: 12,
  md: 14,
  lg: 18,
  pill: 999,
};

export const typography = {
  family: {
    display: "SpaceGrotesk_700Bold",
    heading: "SpaceGrotesk_600SemiBold",
    body: "DMSans_400Regular",
    bodyMedium: "DMSans_500Medium",
    bodySemibold: "DMSans_600SemiBold",
    bodyBold: "DMSans_700Bold",
  },
  size: {
    display: 38,
    title: 28,
    section: 20,
    card: 17,
    body: 16,
    label: 14,
    supporting: 13,
    tiny: 12,
  },
  lineHeight: {
    display: 43,
    title: 34,
    section: 25,
    body: 24,
    supporting: 19,
  },
};

export function getShadows(themeColors) {
  const dark = themeColors.background === "#111111";
  return {
    card: Platform.select({
      ios: {
        shadowColor: themeColors.primaryText,
        shadowOpacity: dark ? 0.24 : 0.08,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: dark ? 5 : 3 },
      default: {},
    }),
    floating: Platform.select({
      ios: {
        shadowColor: themeColors.primaryText,
        shadowOpacity: dark ? 0.34 : 0.16,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
      },
      android: { elevation: dark ? 9 : 7 },
      default: {},
    }),
  };
}

export const shadows = getShadows(themes.light);

export const motion = {
  press: 120,
  icon: 180,
  card: 210,
  screen: 300,
  entrance: 720,
};

export const layout = {
  gutter: 20,
  maxContentWidth: 520,
  touchTarget: 48,
  controlHeight: 52,
  dialogWidth: 420,
  bottomInset: spacing.huge + 84,
};
