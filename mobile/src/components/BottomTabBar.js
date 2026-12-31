import { useMotionDisabled } from "./Motion";
import { AppText } from "./AppText";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RADIAL_MORE_ACTIONS, RadialMoreMenu } from "./RadialMoreMenu";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { privateCopy } from "../utils/privateFactCheck";
import { radii, spacing, typography } from "../theme/tokens";

const tabLayout = LinearTransition.duration(210);
const labelEntrance = FadeIn.duration(145);

const MAIN_ROUTES = new Set(["Home", "NarrativeList", "Settings"]);
const PUBLIC_PROFILE_ROUTE = "More";
const PUBLIC_MAIN_ROUTES = new Set([
  "Home",
  "VaccineInfo",
  "QuestionComposer",
  "NarrativeComposer",
  PUBLIC_PROFILE_ROUTE,
]);

export function isMainRoute(routeName, primaryRoute = "NarrativeList") {
  return MAIN_ROUTES.has(routeName) || routeName === primaryRoute;
}

export function isPublicMainRoute(routeName) {
  return PUBLIC_MAIN_ROUTES.has(routeName);
}

export function BottomTabBar({
  navigation,
  guest = false,
  primaryRoute = "NarrativeList",
  routeName,
}) {
  const reduced = useMotionDisabled();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { language, t } = useLanguage();
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const role = user && user.role;
  const styles = createStyles(colors, isDark);
  const [radialOpen, setRadialOpen] = useState(false);
  const primaryItem =
    primaryRoute === "ReviewQueue"
      ? {
          route: primaryRoute,
          label: t.reviewQueue,
          icon: "clipboard-outline",
        }
      : primaryRoute === "PrivateFactChecks"
        ? {
            route: primaryRoute,
            label: privateCopy(language).title,
            icon: "document-text-outline",
          }
        : primaryRoute === "Admin"
          ? {
              route: primaryRoute,
              label: t.adminDashboard,
              icon: "grid-outline",
            }
          : {
              route: "NarrativeList",
              label: t.myNarratives,
              icon: "document-text-outline",
            };
  const items = guest
    ? [
        {
          route: "Home",
          label: t.home,
          icon: "home-outline",
        },
        {
          route: "VaccineInfo",
          label: t.vaccines,
          icon: "shield-checkmark-outline",
        },
        {
          route: "QuestionComposer",
          label: t.askNavLabel,
          icon: "chatbubble-outline",
        },
        {
          route: "NarrativeComposer",
          label: t.narrativesNavLabel,
          icon: "document-text-outline",
        },
        {
          route: PUBLIC_PROFILE_ROUTE,
          label: t.moreNavLabel,
          icon: "ellipsis-horizontal",
          isMore: true,
        },
      ]
    : [
        {
          route: "Home",
          label: t.home,
          icon: "home-outline",
        },
        primaryItem,
        {
          route: "Settings",
          label: t.accountSettings,
          icon: "settings-outline",
        },
        {
          route: "More",
          label: t.moreNavLabel,
          icon: "ellipsis-horizontal",
          isMore: true,
        },
      ];

  const bottomPadding = Math.max(insets.bottom, spacing.sm);
  // Reserve a full touch target for each icon before expanding the active pill.
  const barWidth = Math.min(440, Math.max(width - 40, items.length * 48 + 12));
  const innerWidth = barWidth - 12;
  const selectedWidth = Math.min(
    innerWidth - 48 * (items.length - 1),
    Math.max(124, innerWidth * (guest ? 0.36 : 0.42)),
  );
  const compactWidth = (innerWidth - selectedWidth) / (items.length - 1);
  const moreAnchor = {
    x: (width + innerWidth - selectedWidth) / 2,
    width: selectedWidth,
    bottom: bottomPadding + 6,
    y: height - bottomPadding - 30,
  };
  const guestActions = [
    { ...RADIAL_MORE_ACTIONS[2], label: t.trackNarrative },
    { ...RADIAL_MORE_ACTIONS[3], label: t.helpSupportTitle },
  ];
  const roleActions =
    role === "reviewer"
      ? [
          {
            id: "ai-review-queue",
            route: "QuestionReviewQueue",
            icon: "clipboard-outline",
            label: t.aiReviewQueueTitle,
          },
          {
            id: "narrative-responses",
            route: "PrivateFactChecks",
            icon: "document-text-outline",
            label: privateCopy(language).title,
          },
          {
            id: "manage-content",
            route: "AdminContent",
            icon: "library-outline",
            label: t.adminManageContent,
          },
        ]
      : role === "chw"
        ? [
            {
              id: "my-questions",
              route: "QuestionList",
              icon: "chatbubble-outline",
              label: t.myQuestions,
            },
          ]
        : role === "community_member"
          ? [
              {
                id: "my-questions",
                route: "QuestionList",
                icon: "chatbubble-outline",
                label: t.myQuestions,
              },
            ]
          : role === "administrator"
            ? [
                {
                  id: "admin-dashboard",
                  route: "Admin",
                  icon: "grid-outline",
                  label: t.adminDashboard,
                },
                {
                  id: "admin-invite",
                  route: "AdminInvite",
                  icon: "person-add-outline",
                  label: t.adminInviteStaff,
                },
                {
                  id: "admin-content",
                  route: "AdminContent",
                  icon: "library-outline",
                  label: t.adminManageContent,
                },
              ]
            : [];
  const resourceActions = [
    {
      id: "official-vaccine-info",
      route: "VaccineInfo",
      icon: "shield-checkmark-outline",
      label: t.officialVaccineInfo,
    },
    {
      id: "approved-narratives",
      route: "ApprovedNarratives",
      icon: "checkmark-circle-outline",
      label: t.approvedNarratives,
    },
    ...(role !== "reviewer" && role !== "chw"
      ? [
          {
            id: "learning-materials",
            route: "VaccineInfo",
            params: { category: "learning_materials" },
            icon: "school-outline",
            label: t.learningMaterials,
          },
        ]
      : []),
    ...(role === "community_member" || role === "chw" || role === "reviewer"
      ? [
          {
            id: "ask-question",
            route: "QuestionComposer",
            icon: "chatbubble-outline",
            label: t.askQuestion,
          },
        ]
      : []),
    ...(role !== "reviewer"
      ? [
          {
            id: "new-narrative",
            route: "NarrativeComposer",
            icon: "document-text-outline",
            label: t.newNarrative,
          },
        ]
      : []),
  ];
  const menuActions = guest
    ? guestActions
    : [...roleActions, ...resourceActions];

  const closeRadialMenu = () => setRadialOpen(false);

  return (
    <View pointerEvents="box-none" style={styles.layer}>
      {menuActions.length ? (
        <RadialMoreMenu
          actions={menuActions}
          anchor={moreAnchor}
          colors={colors}
          dropup
          onAction={(action) =>
            action.params
              ? navigation.navigate(action.route, action.params)
              : navigation.navigate(action.route)
          }
          onRequestClose={closeRadialMenu}
          t={t}
          visible={radialOpen}
        />
      ) : null}
      <View
        pointerEvents="box-none"
        style={[styles.positioner, { paddingBottom: bottomPadding }]}
      >
        <View accessibilityRole="tablist" style={[styles.bar, { width: barWidth }]}>
          {items.map((item) => {
            const active = routeName === item.route;
            const selected = radialOpen ? Boolean(item.isMore) : active;
            return (
              <Animated.View key={item.route} layout={reduced ? undefined : tabLayout}
                style={{ width: selected ? selectedWidth : compactWidth }}>
              <Pressable
                accessibilityRole={item.isMore ? "button" : "tab"}
                accessibilityLabel={item.label}
                accessibilityState={{
                  expanded: item.isMore ? radialOpen : undefined,
                  selected: selected,
                }}
                onPress={() => {
                  if (item.isMore) {
                    setRadialOpen((open) => !open);
                    return;
                  }
                  closeRadialMenu();
                  if (!active) navigation.navigate(item.route);
                }}
                style={({ pressed }) => [
                  styles.item,
                  selected && styles.pill,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={item.isMore && radialOpen ? "close-outline" : item.icon}
                  color={selected ? colors.primaryText : colors.secondaryText}
                  size={22}
                />
                {selected && selectedWidth >= 86 && selectedWidth >= item.label.length * 7 + 44 && (
                  <Animated.View entering={reduced ? undefined : labelEntrance} style={styles.caption}>
                    <AppText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.84} style={styles.label}>
                      {item.label}
                    </AppText>
                  </Animated.View>
                )}
              </Pressable>
              </Animated.View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors, isDark) =>
  StyleSheet.create({
    layer: {
      ...StyleSheet.absoluteFill,
      overflow: "visible",
      zIndex: 30,
    },
    positioner: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: "center",
      paddingHorizontal: spacing.md,
      zIndex: 40,
    },
    bar: {
      padding: 5,
      borderWidth: 1,
      borderRadius: radii.pill,
      backgroundColor: colors.navigationBackground,
      borderColor: isDark ? "#363636" : "#ECECEC",
      flexDirection: "row",
      alignItems: "center",
      boxShadow: isDark
        ? "0 6px 18px rgba(0,0,0,0.32)"
        : "0 6px 16px rgba(17,17,17,0.10), 0 1px 3px rgba(17,17,17,0.04)",
    },
    item: {
      minHeight: 48,
      borderRadius: 24,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
      gap: 8,
    },
    pill: { backgroundColor: isDark ? "#373737" : "#EAEAEA" },
    caption: { flexShrink: 1 },
    label: {
      fontFamily: typography.family.bodySemibold,
      fontSize: 13,
      lineHeight: 18,
      color: colors.primaryText,
    },
    pressed: { opacity: 0.7 },
  });
