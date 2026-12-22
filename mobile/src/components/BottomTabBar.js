import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RADIAL_MORE_ACTIONS, RadialMoreMenu } from "./RadialMoreMenu";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { privateCopy } from "../utils/privateFactCheck";
import { getShadows, radii, spacing } from "../theme/tokens";

const MAIN_ROUTES = new Set([
  "Home",
  "NarrativeList",
  "Settings",
]);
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

export function BottomTabBar({ navigation, guest = false, primaryRoute = "NarrativeList", routeName }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const { user } = useAuth();
  const role = user && user.role;
  const styles = createStyles(colors);
  const [radialOpen, setRadialOpen] = useState(false);
  const moreRotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(moreRotation, {
      toValue: radialOpen ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [moreRotation, radialOpen]);

  const primaryItem = primaryRoute === "ReviewQueue"
    ? { route: primaryRoute, label: t.reviewQueue, icon: "clipboard-outline", activeIcon: "clipboard" }
    : primaryRoute === "PrivateFactChecks"
      ? { route: primaryRoute, label: privateCopy(language).title, icon: "document-text-outline", activeIcon: "document-text" }
      : primaryRoute === "Admin"
        ? { route: primaryRoute, label: t.adminDashboard, icon: "grid-outline", activeIcon: "grid" }
        : { route: "NarrativeList", label: t.myNarratives, icon: "document-text-outline", activeIcon: "document-text" };
  const items = guest
    ? [
      { route: "Home", label: t.home, icon: "home-outline", activeIcon: "home" },
      { route: "VaccineInfo", label: t.vaccines, icon: "shield-checkmark-outline", activeIcon: "shield-checkmark" },
      { route: "QuestionComposer", label: t.askNavLabel, icon: "help-circle-outline", activeIcon: "help-circle" },
      { route: "NarrativeComposer", label: t.narrativesNavLabel, icon: "document-text-outline", activeIcon: "document-text" },
      { route: PUBLIC_PROFILE_ROUTE, label: t.moreNavLabel, icon: "ellipsis-horizontal-circle-outline", activeIcon: "ellipsis-horizontal-circle", isMore: true },
    ]
    : [
      { route: "Home", label: t.home, icon: "home-outline", activeIcon: "home" },
      primaryItem,
      { route: "Settings", label: t.accountSettings, icon: "settings-outline", activeIcon: "settings" },
      { route: "More", label: t.moreNavLabel, icon: "ellipsis-horizontal-circle-outline", activeIcon: "ellipsis-horizontal-circle", isMore: true },
    ];

  const bottomPadding = Math.max(insets.bottom, spacing.sm);
  const moreAnchor = {
    x: width / 2 + ((items.length - 1) / 2) * (48 + spacing.xs),
    y: height - bottomPadding - 28,
  };
  const guestActions = [
    { ...RADIAL_MORE_ACTIONS[0], label: t.login },
    { ...RADIAL_MORE_ACTIONS[1], label: t.createAccount },
    { ...RADIAL_MORE_ACTIONS[2], label: t.trackNarrative },
    { ...RADIAL_MORE_ACTIONS[3], label: t.helpSupportTitle },
  ];
  const roleActions = role === "reviewer"
    ? [
        { id: "ai-review-queue", route: "QuestionReviewQueue", icon: "sparkles-outline", label: t.aiReviewQueueTitle },
        { id: "narrative-responses", route: "PrivateFactChecks", icon: "document-text-outline", label: privateCopy(language).title },
        { id: "manage-content", route: "AdminContent", icon: "library-outline", label: t.adminManageContent },
      ]
    : role === "chw"
      ? [
          { id: "my-questions", route: "QuestionList", icon: "help-circle-outline", label: t.myQuestions },
        ]
      : role === "community_member"
        ? [
            { id: "my-questions", route: "QuestionList", icon: "help-circle-outline", label: t.myQuestions },
          ]
        : role === "administrator"
          ? [
              { id: "admin-dashboard", route: "Admin", icon: "grid-outline", label: t.adminDashboard },
              { id: "admin-invite", route: "AdminInvite", icon: "person-add-outline", label: t.adminInviteStaff },
              { id: "admin-content", route: "AdminContent", icon: "library-outline", label: t.adminManageContent },
            ]
          : [];
  const resourceActions = [
    { id: "official-vaccine-info", route: "VaccineInfo", icon: "shield-checkmark-outline", label: t.officialVaccineInfo },
    { id: "approved-narratives", route: "ApprovedNarratives", icon: "checkmark-circle-outline", label: t.approvedNarratives },
    ...(role !== "reviewer" && role !== "chw" ? [
      { id: "learning-materials", route: "VaccineInfo", params: { category: "learning_materials" }, icon: "school-outline", label: t.learningMaterials },
    ] : []),
    ...(role === "community_member" || role === "chw" || role === "reviewer" ? [
      { id: "ask-question", route: "QuestionComposer", icon: "help-circle-outline", label: t.askQuestion },
    ] : []),
    ...(role !== "reviewer" ? [
      { id: "new-narrative", route: "NarrativeComposer", icon: "document-text-outline", label: t.newNarrative },
    ] : []),
  ];
  const menuActions = guest ? guestActions : [...roleActions, ...resourceActions];

  const closeRadialMenu = () => setRadialOpen(false);

  return (
    <View pointerEvents="box-none" style={styles.layer}>
      {menuActions.length ? (
        <RadialMoreMenu
          actions={menuActions}
          anchor={moreAnchor}
          colors={colors}
          dropup={!guest}
          onAction={(action) => action.params
            ? navigation.navigate(action.route, action.params)
            : navigation.navigate(action.route)}
          onRequestClose={closeRadialMenu}
          t={t}
          visible={radialOpen}
        />
      ) : null}
      <View
        pointerEvents="box-none"
        style={[
          styles.positioner,
          { paddingBottom: bottomPadding },
        ]}
      >
      <View accessibilityRole="tablist" style={styles.bar}>
        {items.map((item) => {
          const active = routeName === item.route;
          const selected = active || (item.isMore && radialOpen);
          return (
            <Pressable
              accessibilityRole={item.isMore ? "button" : "tab"}
              accessibilityLabel={item.label}
              accessibilityState={{
                expanded: item.isMore ? radialOpen : undefined,
                selected: selected,
              }}
              key={item.route}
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
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.iconCircle, selected && styles.activeIconCircle]}>
                {item.isMore ? (
                  <Animated.View
                    style={{
                      transform: [
                        {
                          rotate: moreRotation.interpolate({
                            inputRange: [0, 1],
                            outputRange: ["0deg", "135deg"],
                          }),
                        },
                      ],
                    }}
                  >
                    <Ionicons
                      color={selected ? colors.orange : colors.muted}
                      name={active ? item.activeIcon : item.icon}
                      size={21}
                    />
                  </Animated.View>
                ) : (
                  <Ionicons color={selected ? colors.orange : colors.muted} name={selected ? item.activeIcon : item.icon} size={21} />
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
      </View>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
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
    alignSelf: "center",
    minHeight: 56,
    padding: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    ...getShadows(colors).floating,
  },
  item: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.creamLight,
    borderWidth: 1,
    borderColor: "transparent",
  },
  activeIconCircle: {
    backgroundColor: colors.orangeLight,
    borderWidth: 1,
    borderColor: colors.orange,
    ...getShadows(colors).card,
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
});
