import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, StyleSheet, View } from "react-native";

import { useTheme } from "../context/ThemeContext";
import { radii, spacing, typography } from "../theme/tokens";
import { AppText } from "./AppText";

const KNOB_SIZE = 58;

export function SlideToContinue({ label, hint, onComplete }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [trackWidth, setTrackWidth] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const fillProgress = useRef(new Animated.Value(0)).current;
  const trackWidthRef = useRef(0);
  const completedRef = useRef(false);
  const callbackRef = useRef(onComplete);

  useEffect(() => {
    callbackRef.current = onComplete;
  }, [onComplete]);

  const complete = () => {
    if (completedRef.current || trackWidthRef.current === 0) return;
    completedRef.current = true;
    const max = Math.max(0, trackWidthRef.current - KNOB_SIZE - spacing.xs * 2);
    Animated.parallel([
      Animated.spring(progress, {
        toValue: max,
        useNativeDriver: true,
        damping: 18,
        stiffness: 180,
        mass: 0.7,
      }),
      Animated.spring(fillProgress, {
        toValue: max,
        useNativeDriver: false,
        damping: 18,
        stiffness: 180,
        mass: 0.7,
      }),
    ]).start(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      callbackRef.current();
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 4,
      onPanResponderMove: (_, gestureState) => {
        if (completedRef.current) return;
        const max = Math.max(0, trackWidthRef.current - KNOB_SIZE - spacing.xs * 2);
        const nextProgress = Math.min(max, Math.max(0, gestureState.dx));
        progress.setValue(nextProgress);
        fillProgress.setValue(nextProgress);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (completedRef.current) return;
        const max = Math.max(0, trackWidthRef.current - KNOB_SIZE - spacing.xs * 2);
        const current = Math.min(max, Math.max(0, gestureState.dx));
        if (current >= max * 0.72) {
          complete();
        } else {
          Animated.parallel([
            Animated.spring(progress, {
              toValue: 0,
              useNativeDriver: true,
              damping: 18,
              stiffness: 220,
              mass: 0.7,
            }),
            Animated.spring(fillProgress, {
              toValue: 0,
              useNativeDriver: false,
              damping: 18,
              stiffness: 220,
              mass: 0.7,
            }),
          ]).start();
        }
      },
    }),
  ).current;

  const onTrackLayout = (event) => {
    const width = event.nativeEvent.layout.width;
    trackWidthRef.current = width;
    setTrackWidth(width);
  };

  const max = Math.max(0, trackWidth - KNOB_SIZE - spacing.xs * 2);
  const fillWidth = fillProgress.interpolate({
    inputRange: [0, Math.max(1, max)],
    outputRange: [0, Math.max(1, max + KNOB_SIZE)],
    extrapolate: "clamp",
  });
  const arrowX = progress.interpolate({
    inputRange: [0, Math.max(1, max)],
    outputRange: [0, 5],
    extrapolate: "clamp",
  });

  return (
    <View>
      <View
        accessibilityHint={hint}
        accessibilityLabel={label}
        accessibilityRole="adjustable"
        onLayout={onTrackLayout}
        style={styles.track}
        {...panResponder.panHandlers}
      >
        <Animated.View style={[styles.fill, { width: fillWidth }]} />
        <AppText pointerEvents="none" style={styles.trackLabel}>{label}</AppText>
        <Animated.View
          style={[styles.knob, { transform: [{ translateX: progress }] }]}
          {...panResponder.panHandlers}
        >
          <Animated.View style={{ transform: [{ translateX: arrowX }] }}>
            <Ionicons color={colors.white} name="arrow-forward" size={22} />
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  track: {
    minHeight: 70,
    borderRadius: radii.pill,
    backgroundColor: "rgba(2, 7, 18, 0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    justifyContent: "center",
    overflow: "hidden",
    paddingHorizontal: spacing.xs,
  },
  fill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(217, 84, 30, 0.42)",
  },
  trackLabel: {
    color: "#FFFFFF",
    fontFamily: typography.family.bodySemibold,
    fontSize: 14,
    letterSpacing: 0.2,
    textAlign: "center",
  },
  knob: {
    position: "absolute",
    left: spacing.xs,
    top: 5,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.orange,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    shadowColor: "#000000",
    shadowOpacity: 0.34,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});
