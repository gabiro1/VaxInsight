import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const AnimatedSafeArea = Animated.createAnimatedComponent(SafeAreaView);

function useFeedback(kind, trigger) {
  const [progress] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!trigger) return;
    let active = true;
    let animation;
    const finish = () => {
      active = false;
      animation?.stop();
      progress.setValue(1);
    };
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", reduced => {
      if (reduced) finish();
    });
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active) return;
      if (reduced) return finish();
      animation = Animated.timing(progress, {
        toValue: 1,
        duration: kind === "error" ? 260 : 210,
        easing: kind === "error" ? Easing.linear : Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      });
      progress.setValue(0);
      animation.start();
    }).catch(finish);
    return () => {
      listener.remove();
      finish();
    };
  }, [kind, trigger, progress]);
  return progress;
}

export function ErrorShake({ error, style, ...props }) {
  const progress = useFeedback("error", error);
  const translateX = progress.interpolate({
    inputRange: [0, 0.18, 0.38, 0.58, 0.8, 1],
    outputRange: [0, -5, 4, -3, 2, 0],
  });
  return <Animated.View {...props} style={[style, { transform: [{ translateX }] }]} />;
}

export function RevealScreen(props) {
  return <Reveal fullScreen {...props} />;
}

export function Reveal({ style, fullScreen = false, ...props }) {
  const Container = fullScreen ? AnimatedSafeArea : Animated.View;
  const progress = useFeedback("reveal", true);
  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] });
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [3, 0] });
  return <Container {...props} style={[style, { opacity, transform: [{ translateY }] }]} />;
}
