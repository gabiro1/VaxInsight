import { useEffect, useState } from "react";
import { AccessibilityInfo, Pressable } from "react-native";
import Animated, { FadeInDown, LinearTransition, ZoomIn } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "./AppText";

export function useMotionDisabled() {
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
    return () => { pending = false; subscription.remove(); };
  }, []);
  return disabled;
}

const expand = LinearTransition.duration(225);
const enter = FadeInDown.duration(180);
export const receiptEntrance = ZoomIn.duration(240);

export function Disclosure({ title, children, style }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Animated.View layout={expand} style={style}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
        onPress={() => setOpen(value => !value)}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <AppText variant="card" style={{ flex: 1 }}>{title}</AppText>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} color={colors.secondaryText} size={22} />
      </Pressable>
      {open && <Animated.View entering={enter} style={{ gap: 10 }}>{children}</Animated.View>}
    </Animated.View>
  );
}
