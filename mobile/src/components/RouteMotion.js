import { createContext, useContext, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Keyboard, StyleSheet, View, useWindowDimensions } from "react-native";
import { usePreventRemove } from "@react-navigation/native";
import Animated, {
  cancelAnimation, Easing, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "./AppText";
import { spacing } from "../theme/tokens";

const Journey = createContext(null);

// Store only screen coordinates in route params. Native view handles stay on Home.
export function measureOrigin(ref, reduced, navigate) {
  if (reduced || !ref.current) return navigate(undefined);
  let done = false;
  const complete = origin => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    navigate(origin);
  };
  const timer = setTimeout(() => complete(undefined), 100);
  ref.current.measureInWindow((x, y, width, height) => {
    complete(width > 0 && height > 0 ? { x, y, width, height } : undefined);
  });
}

export function motionOptions({ route }) {
  if (!route.params?.origin) return {};
  return {
    animation: "none", presentation: "transparentModal", gestureEnabled: false,
    contentStyle: { backgroundColor: "transparent" },
  };
}

export function motionLayout({ children, route, navigation }) {
  const origin = route.params?.origin;
  if (!origin) return children;
  return (
    <RouteMotion origin={origin} navigation={navigation} chat={route.name === "QuestionComposer"}>
      {children}
    </RouteMotion>
  );
}

function RouteMotion({ children, origin, navigation, chat }) {
  const { width, height } = useWindowDimensions();
  const [settled, setSettled] = useState(false);
  const [reduced, setReduced] = useState(false);
  const progress = useSharedValue(0);
  const scroll = useSharedValue(0);
  const closing = useRef(null);
  const x = origin.x + origin.width / 2;
  const y = origin.y + origin.height / 2;
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + 4;

  function finish() {
    const action = closing.current;
    if (action) navigation.dispatch(action);
    else setSettled(true);
  }

  useEffect(() => {
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", value => {
      setReduced(value);
      if (value) {
        cancelAnimation(progress);
        progress.value = closing.current ? 0 : 1;
        finish();
      }
    });
    progress.value = withTiming(1, {
      duration: chat ? 425 : 380, easing: Easing.out(Easing.cubic),
    }, finished => { if (finished) scheduleOnRN(finish); });
    return () => {
      listener.remove();
      cancelAnimation(progress);
    };
  }, [progress, chat]);

  usePreventRemove(!reduced, ({ data }) => {
    if (closing.current) return;
    if (!["POP", "GO_BACK"].includes(data.action.type)) {
      navigation.dispatch(data.action);
      return;
    }
    Keyboard.dismiss();
    closing.current = data.action;
    setSettled(false);
    progress.value = withTiming(0, {
      duration: 275, easing: Easing.inOut(Easing.cubic),
    }, finished => { if (finished) scheduleOnRN(finish); });
  });

  // The inner viewport stays at its final size as the outer mask grows.
  // Opposite offsets prevent text from reflowing or moving with the mask.
  const mask = useAnimatedStyle(() => {
    const p = progress.value;
    const r = 24 + (radius - 24) * p;
    const ripple = Math.sin(Math.PI * p) * 0.12;
    if (chat) return {
      left: x - r, top: y - r * (1 + ripple), width: r * 2, height: r * 2 * (1 + ripple),
      borderRadius: r, borderBottomLeftRadius: r * (1 - ripple * 2),
    };
    return {
      left: origin.x * (1 - p), top: origin.y * (1 - p),
      width: origin.width + (width - origin.width) * p,
      height: origin.height + (height - origin.height) * p,
      borderRadius: 18 * (1 - p),
    };
  });
  const viewport = useAnimatedStyle(() => {
    const p = progress.value;
    const r = 24 + (radius - 24) * p;
    return {
      left: chat ? r - x : -origin.x * (1 - p),
      top: chat ? r * (1 + Math.sin(Math.PI * p) * 0.12) - y : -origin.y * (1 - p),
    };
  });
  return (
    <Journey.Provider value={{ progress, origin, scroll }}>
      <View style={styles.root}>
        <Animated.View style={[styles.clip, settled ? StyleSheet.absoluteFill : mask]}>
          <Animated.View style={settled ? StyleSheet.absoluteFill : [styles.viewport, { width, height }, viewport]}>
            {children}
          </Animated.View>
        </Animated.View>
      </View>
    </Journey.Provider>
  );
}

export function ArticleScroll({ children, ...props }) {
  const scroll = useContext(Journey)?.scroll;
  const onScroll = useAnimatedScrollHandler(event => {
    if (scroll) scroll.value = event.contentOffset.y;
  });
  return (
    <Animated.ScrollView {...props} onScroll={onScroll} scrollEventThrottle={16}>
      {children}
    </Animated.ScrollView>
  );
}

export function ArticleBody({ children, style }) {
  const progress = useContext(Journey)?.progress;
  const reveal = useAnimatedStyle(() => ({
    opacity: progress ? Math.min(1, Math.max(0, (progress.value - 0.93) / 0.07)) : 1,
  }));
  return <Animated.View style={[style, reveal]}>{children}</Animated.View>;
}

export function ArticleHeading({ title, titleStyle }) {
  const journey = useContext(Journey);
  const { colors } = useTheme();
  const content = (
    <>
      <Ionicons name="newspaper-outline" size={23} color={colors.secondaryText} />
      <AppText variant="title" style={[titleStyle, { flex: 1 }]}>{title}</AppText>
    </>
  );
  return journey ? (
    <MovingHeading {...journey}>{content}</MovingHeading>
  ) : <View style={styles.heading}>{content}</View>;
}

function MovingHeading({ children, progress, origin, scroll }) {
  const target = useRef(null);
  const position = useSharedValue(null);
  const movement = useAnimatedStyle(() => {
    if (!position.value) return {};
    const remaining = 1 - progress.value;
    return {
      transform: [
        { translateX: (origin.x + spacing.lg - position.value.x) * remaining },
        { translateY: (origin.y + spacing.lg - position.value.y + scroll.value) * remaining },
        { scale: 1 - 0.28 * remaining },
      ],
    };
  });
  return (
    <View ref={target} style={{ zIndex: 2 }} collapsable={false} onLayout={() => {
      target.current?.measureInWindow((x, y) => { position.value = { x, y }; });
    }}>
      <Animated.View style={[styles.heading, styles.shared, movement]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  clip: { position: "absolute", inset: 0, overflow: "hidden" },
  viewport: { position: "absolute" },
  heading: { flexDirection: "row", gap: spacing.xs, alignItems: "center" },
  shared: { transformOrigin: "left top" },
});
