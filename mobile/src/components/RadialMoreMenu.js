import { Headset, LogIn, SearchCheck, UserPlus, X } from "lucide-react-native";
import { useMotionDisabled } from "./Motion";
import { useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useSafeAreaInsets } from "react-native-safe-area-context";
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

export function RadialMoreMenu({ actions, anchor, colors, dropup = false, onAction, onRequestClose, t, visible }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const [hoveredId, setHoveredId] = useState(null);
  const [pressedId, setPressedId] = useState(null);
  const pendingAction = useRef(null);
  const reduced = useMotionDisabled();
  const animation = useRef(null);
  const onActionRef = useRef(onAction);
  const menuProgress = useRef(new Animated.Value(0)).current;
  const itemProgressRef = useRef([]);
  if (itemProgressRef.current.length !== actions.length) {
    itemProgressRef.current = actions.map((_, index) => itemProgressRef.current[index] || new Animated.Value(0));
  }
  const itemProgress = itemProgressRef.current;
  const styles = createStyles(colors);

  onActionRef.current = onAction;

  const radialRadius = Math.min(108, Math.max(68, width * 0.22));
  const offsets = ANGLES.map((angle) => getOffset(angle, radialRadius));
  const dropupWidth = Math.min(312, width - 32);
  useEffect(() => {
    animation.current?.stop();

    if (reduced) {
      menuProgress.setValue(visible ? 1 : 0);
      itemProgress.forEach((value) => value.setValue(visible ? 1 : 0));
      setMounted(visible);
      if (!visible) {
        setHoveredId(null);
        setPressedId(null);
        const action = pendingAction.current;
        pendingAction.current = null;
        if (action) onActionRef.current(action);
      }
      return;
    }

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
  }, [visible, reduced]);

  useEffect(() => () => animation.current?.stop(), []);

  if (!mounted || !anchor) return null;

  const scrimColor = colors.background === "#111111" ? "rgba(0, 0, 0, 0.16)" : "rgba(17, 17, 17, 0.06)";

  const items = actions.map((action, index) => {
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
            left: dropup ? 0 : anchor.x - ITEM_SIZE / 2,
            top: dropup ? 0 : anchor.y - ITEM_SIZE / 2,
            opacity: progress,
            transform: [
              ...(dropup
                ? [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }]
                : [
                    { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, offset.x] }) },
                    { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, offset.y] }) },
                  ]),
              {
                scale: progress.interpolate({
                  inputRange: [0, 0.7, 1],
                  outputRange: [0.92, 1.02, highlighted ? 1.02 : 1],
                }),
              },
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
            if (!visible || pendingAction.current) return;
            pendingAction.current = action;
            onRequestClose();
          }}
          onPressIn={() => setPressedId(action.id)}
          onPressOut={() => setPressedId(null)}
          style={({ pressed }) => [
            dropup ? styles.dropupActionButton : styles.actionButton,
            {
              backgroundColor: highlighted ? colors.surfaceSecondary : colors.navigationBackground,
              borderColor: highlighted ? colors.inputBorder : colors.border,
            },
            pressed && styles.actionPressed,
          ]}
        >
          {Icon ? (
            <Icon
              color={colors.icon}
              size={22}
              strokeWidth={2.1}
            />
          ) : (
            <Ionicons
              color={colors.icon}
              name={action.icon}
              size={22}
            />
          )}
          {dropup ? (
            <AppText
              style={[
                styles.dropupActionLabel,
                { color: highlighted ? colors.primaryButtonText : colors.primaryText },
              ]}
            >
              {action.label}
            </AppText>
          ) : highlighted ? (
            <View pointerEvents="none" style={[styles.tooltip, { backgroundColor: colors.navigationBackground }]}>
              <AppText style={[styles.tooltipText, { color: colors.primaryText }]}>{action.label}</AppText>
            </View>
          ) : null}
        </Pressable>
      </Animated.View>
    );
  });

  return (
    <Modal animationType="none" onRequestClose={onRequestClose} statusBarTranslucent transparent visible={mounted}>
      <View accessibilityViewIsModal onAccessibilityEscape={onRequestClose} style={styles.root}>
        <Pressable accessible={false} onPress={onRequestClose} style={StyleSheet.absoluteFill}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: scrimColor, opacity: menuProgress }]}
          />
        </Pressable>
        <View pointerEvents="box-none" style={styles.menuLayer}>
          {dropup && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.close + " " + t.moreNavLabel}
              onPress={onRequestClose}
              style={[
                styles.close,
                { left: anchor.x - anchor.width / 2, width: anchor.width, bottom: anchor.bottom },
              ]}
            >
              <X size={21} color={colors.primaryText} />
              {anchor.width >= Math.max(86, t.moreNavLabel.length * 7 + 44) && (
                <AppText variant="label" numberOfLines={1}>
                  {t.moreNavLabel}
                </AppText>
              )}
            </Pressable>
          )}
          {!dropup && (
            <Animated.View
              style={[
                styles.center,
                {
                  backgroundColor: colors.navigationBackground,
                  borderColor: colors.border,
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
                <X color={colors.secondaryText} size={25} strokeWidth={2.2} />
              </Pressable>
            </Animated.View>
          )}

          {dropup ? (
            <ScrollView
              style={[
                styles.panel,
                {
                  width: dropupWidth,
                  left: Math.max(
                    spacing.md,
                    Math.min(width - dropupWidth - spacing.md, anchor.x - dropupWidth / 2),
                  ),
                  bottom: anchor.bottom + ITEM_SIZE + spacing.md,
                  maxHeight: height - insets.top - anchor.bottom - ITEM_SIZE - spacing.xl,
                },
              ]}
              contentContainerStyle={{ paddingVertical: spacing.xxs }}
            >
              {items}
            </ScrollView>
          ) : (
            items
          )}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    root: { flex: 1 },
    panel: {
      position: "absolute",
      backgroundColor: colors.navigationBackground,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.lg,
      ...getShadows(colors).floating,
    },
    close: {
      position: "absolute",
      minHeight: ITEM_SIZE,
      borderRadius: radii.pill,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      backgroundColor: colors.surfaceSecondary,
    },
    menuLayer: { ...StyleSheet.absoluteFill },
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
    dropupActionPosition: { width: "100%" },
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
      minHeight: 52,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.md,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    dropupActionLabel: {
      flex: 1,
      fontFamily: typography.family.bodySemibold,
      fontSize: 15,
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
