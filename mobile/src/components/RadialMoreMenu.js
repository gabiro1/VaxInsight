import {
  Headset,
  LogIn,
  SearchCheck,
  UserPlus,
  X,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { AppText } from "./AppText";
import { getShadows, radii, spacing, typography } from "../theme/tokens";

const ITEM_SIZE = 48;
const CENTER_SIZE = 68;
const OPEN_DURATION = 210;
const CLOSE_DURATION = 190;
const STAGGER_DELAY = 38;
const ANGLES = [-180, -150, -120, -90];

export const RADIAL_MORE_ACTIONS = [
  { id: "login", route: "Login", Icon: LogIn },
  { id: "register", route: "Register", Icon: UserPlus },
  { id: "track", route: "TrackNarrative", Icon: SearchCheck },
  { id: "support", route: "HelpSupport", Icon: Headset },
];

function getOffset(angle, radius) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: Math.cos(radians) * radius,
    y: Math.sin(radians) * radius,
  };
}

export function RadialMoreMenu({
  actions,
  anchor,
  colors,
  dropup = false,
  onAction,
  onRequestClose,
  t,
  visible,
}) {
  const { width } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [hoveredId, setHoveredId] = useState(null);
  const [pressedId, setPressedId] = useState(null);
  const pendingAction = useRef(null);
  const animation = useRef(null);
  const onActionRef = useRef(onAction);
  const menuProgress = useRef(new Animated.Value(0)).current;
  const itemProgressRef = useRef([]);
  if (itemProgressRef.current.length !== actions.length) {
    itemProgressRef.current = actions.map(
      (_, index) => itemProgressRef.current[index] || new Animated.Value(0),
    );
  }
  const itemProgress = itemProgressRef.current;
  const styles = createStyles(colors);

  onActionRef.current = onAction;

  const radialRadius = Math.min(108, Math.max(68, width * 0.22));
  const offsets = ANGLES.map((angle) => getOffset(angle, radialRadius));
  const dropupWidth = Math.min(312, width - 32);
  const dropupItemHeight = 52;
  const dropupHeight = actions.length * dropupItemHeight + spacing.sm;

  useEffect(() => {
    animation.current?.stop();

    if (visible) {
      setMounted(true);
      menuProgress.setValue(0);
      itemProgress.forEach((progress) => progress.setValue(0));
      animation.current = Animated.parallel([
        Animated.timing(menuProgress, {
          toValue: 1,
          duration: OPEN_DURATION,
          useNativeDriver: true,
        }),
        Animated.stagger(
          STAGGER_DELAY,
          itemProgress.map((progress) =>
            Animated.timing(progress, {
              toValue: 1,
              duration: OPEN_DURATION - 30,
              useNativeDriver: true,
            }),
          ),
        ),
      ]);
      animation.current.start();
      return undefined;
    }

    if (!mounted) return undefined;

    animation.current = Animated.parallel([
      Animated.timing(menuProgress, {
        toValue: 0,
        duration: CLOSE_DURATION,
        useNativeDriver: true,
      }),
      Animated.stagger(
        24,
        [...itemProgress].reverse().map((progress) =>
          Animated.timing(progress, {
            toValue: 0,
            duration: CLOSE_DURATION - 25,
            useNativeDriver: true,
          }),
        ),
      ),
    ]);
    animation.current.start(({ finished }) => {
      if (!finished) return;
      setMounted(false);
      setHoveredId(null);
      setPressedId(null);
      const action = pendingAction.current;
      pendingAction.current = null;
      if (action) onActionRef.current(action);
    });

    return undefined;
  }, [visible]);

  if (!mounted || !anchor) return null;

  const scrimColor = colors.background === "#111111"
    ? "rgba(0, 0, 0, 0.16)"
    : "rgba(17, 17, 17, 0.06)";

  return (
    <Modal
      animationType="none"
      onRequestClose={onRequestClose}
      statusBarTranslucent
      transparent
      visible={mounted}
    >
      <View pointerEvents="box-none" style={styles.root}>
        <Animated.View
          style={[styles.dismissLayer, { backgroundColor: scrimColor, opacity: menuProgress }]}
        >
          <Pressable
            accessibilityLabel={t.close}
            accessibilityRole="button"
            onPress={onRequestClose}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>

        <View pointerEvents="box-none" style={styles.menuLayer}>
          <Animated.View
            style={[
              styles.center,
              {
                backgroundColor: colors.navigationBackground,
                borderColor: colors.primaryAccent,
                left: anchor.x - CENTER_SIZE / 2,
                opacity: menuProgress,
                shadowColor: colors.primaryText,
                top: anchor.y - CENTER_SIZE / 2,
                transform: [
                  {
                    scale: menuProgress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.72, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <Pressable
              accessibilityLabel={t.close}
              accessibilityRole="button"
              onPress={onRequestClose}
              style={styles.centerButton}
            >
              <X color={colors.primaryAccent} size={25} strokeWidth={2.2} />
            </Pressable>
          </Animated.View>

          {actions.map((action, index) => {
            const Icon = action.Icon;
            const offset = offsets[index] || offsets[offsets.length - 1];
            const progress = itemProgress[index] || itemProgress[0];
            const highlighted = hoveredId === action.id || pressedId === action.id;
            return (
              <Animated.View
                key={action.id}
                style={[
                  dropup ? styles.dropupActionPosition : styles.actionPosition,
                  {
                    left: dropup
                      ? Math.max(16, Math.min(width - dropupWidth - 16, anchor.x - dropupWidth / 2))
                      : anchor.x - ITEM_SIZE / 2,
                    opacity: progress,
                    top: dropup
                      ? Math.max(16, anchor.y - dropupHeight - CENTER_SIZE / 2) + index * dropupItemHeight
                      : anchor.y - ITEM_SIZE / 2,
                    width: dropup ? dropupWidth : ITEM_SIZE,
                    transform: [
                      ...(dropup
                        ? [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }]
                        : [
                            { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, offset.x] }) },
                            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, offset.y] }) },
                          ]),
                      { scale: progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.92, 1.02, highlighted ? 1.02 : 1] }) },
                    ],
                  },
                ]}
              >
                <Pressable
                  accessibilityLabel={action.label}
                  accessibilityRole="button"
                  onHoverIn={() => setHoveredId(action.id)}
                  onHoverOut={() => setHoveredId(null)}
                  onPress={() => {
                    pendingAction.current = action;
                    onRequestClose();
                  }}
                  onPressIn={() => setPressedId(action.id)}
                  onPressOut={() => setPressedId(null)}
                  style={({ pressed }) => [
                    dropup ? styles.dropupActionButton : styles.actionButton,
                    {
                      backgroundColor: highlighted
                        ? colors.primaryAccent
                        : colors.navigationBackground,
                      borderColor: highlighted
                        ? colors.primaryAccent
                        : colors.border,
                    },
                    pressed && styles.actionPressed,
                  ]}
                >
                  {Icon ? (
                    <Icon
                      color={highlighted ? colors.primaryButtonText : colors.primaryAccent}
                      size={22}
                      strokeWidth={2.1}
                    />
                  ) : (
                    <Ionicons
                      color={highlighted ? colors.primaryButtonText : colors.primaryAccent}
                      name={action.icon}
                      size={22}
                    />
                  )}
                  {dropup ? (
                    <AppText style={[styles.dropupActionLabel, { color: highlighted ? colors.primaryButtonText : colors.primaryText }]}>
                      {action.label}
                    </AppText>
                  ) : highlighted ? (
                    <View
                      pointerEvents="none"
                      style={[styles.tooltip, { backgroundColor: colors.navigationBackground }]}
                    >
                      <AppText style={[styles.tooltipText, { color: colors.primaryText }]}>
                        {action.label}
                      </AppText>
                    </View>
                  ) : null}
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors) => StyleSheet.create({
  root: { flex: 1 },
  dismissLayer: { ...StyleSheet.absoluteFillObject },
  menuLayer: { ...StyleSheet.absoluteFillObject },
  center: {
    position: "absolute",
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    borderWidth: 1,
    ...getShadows(colors).floating,
  },
  centerButton: {
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  actionPosition: {
    position: "absolute",
    width: ITEM_SIZE,
    height: ITEM_SIZE,
  },
  dropupActionPosition: {
    position: "absolute",
    height: ITEM_SIZE,
  },
  actionButton: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: ITEM_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    ...getShadows(colors).card,
  },
  actionPressed: { transform: [{ scale: 0.94 }] },
  dropupActionButton: {
    width: "100%",
    height: ITEM_SIZE,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    ...getShadows(colors).card,
  },
  dropupActionLabel: {
    flex: 1,
    fontFamily: typography.family.bodySemibold,
    fontSize: typography.size.small,
  },
  tooltip: {
    position: "absolute",
    bottom: ITEM_SIZE + spacing.xs,
    left: -44,
    minWidth: 136,
    maxWidth: 180,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    alignItems: "center",
    ...getShadows(colors).card,
  },
  tooltipText: {
    fontFamily: typography.family.bodySemibold,
    fontSize: typography.size.tiny,
    textAlign: "center",
  },
});
