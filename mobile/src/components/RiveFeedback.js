import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, View } from "react-native";

// Native Rive/Nitro animations can take down the Android activity on the
// submission receipt. Keep feedback JS-only so the tracking code stays visible.
function useMotionDisabled() {
  const [disabled, setDisabled] = useState(true);
  useEffect(() => {
    let pending = true;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", value => {
      pending = false;
      setDisabled(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (pending) setDisabled(value);
    }).catch(() => {});
    return () => {
      pending = false;
      subscription.remove();
    };
  }, []);
  return disabled;
}

const CONFETTI = [
  { color: "#F59E0B", x: -54, y: -38, rotate: 120 },
  { color: "#10B981", x: 48, y: -48, rotate: -140 },
  { color: "#3B82F6", x: -38, y: 46, rotate: 95 },
  { color: "#EC4899", x: 56, y: 32, rotate: -110 },
  { color: "#8B5CF6", x: 4, y: -64, rotate: 160 },
  { color: "#F97316", x: -64, y: 8, rotate: -80 },
];

export function ReceiptBurst() {
  const disabled = useMotionDisabled();
  const [expired, setExpired] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (disabled) return undefined;
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start();
    const timer = setTimeout(() => setExpired(true), 2400);
    return () => {
      animation.stop();
      clearTimeout(timer);
    };
  }, [disabled, progress]);

  if (disabled || expired) return null;
  const opacity = progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1, 0] });

  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", top: -12, left: 0, right: 0, height: 100, alignItems: "center" }}
    >
      {CONFETTI.map((piece, index) => {
        const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, piece.x] });
        const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, piece.y] });
        const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${piece.rotate}deg`] });
        return (
          <Animated.View
            key={index}
            style={{
              position: "absolute",
              width: 8,
              height: 8,
              borderRadius: Platform.OS === "ios" ? 4 : 2,
              backgroundColor: piece.color,
              opacity,
              transform: [{ translateX }, { translateY }, { rotate }],
            }}
          />
        );
      })}
    </View>
  );
}

export function ThinkingIcon({ children }) {
  return children;
}
