import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { layout, radii, spacing } from "../theme/tokens";

export function Skeleton({ label, variant = "list", count = 2, fullScreen = false }) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let active = true;
    const pulse = Animated.loop(Animated.sequence(
      [0.48, 1].map(toValue => Animated.timing(opacity, {
        toValue, duration: 750, useNativeDriver: true, isInteraction: false,
      })),
    ));
    function update(reduced) {
      if (!active) return;
      pulse.stop();
      pulse.reset();
      opacity.setValue(1);
      if (!reduced) pulse.start();
    }
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", update);
    AccessibilityInfo.isReduceMotionEnabled().then(update).catch(() => update(true));
    return () => {
      active = false;
      listener.remove();
      pulse.stop();
    };
  }, [opacity]);

  const block = (width, height = 12) => (
    <View style={{ width, height, backgroundColor: colors.divider, borderRadius: radii.pill }} />
  );
  const content = (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }}
      style={[styles.stack, fullScreen && styles.page]}>
      {fullScreen && (
        <Animated.View style={[styles.row, { opacity }]}>
          {block(34, 34)}
          {block("46%", 20)}
        </Animated.View>
      )}
      {variant === "lines" ? (
        <Animated.View style={{ gap: spacing.sm, opacity }}>{block("92%")}{block("63%")}</Animated.View>
      ) : variant === "stats" ? (
        <Animated.View style={[styles.row, { opacity }]}>
          {[0, 1, 2].map(key => (
            <View key={key} style={styles.lines}>{block("48%", 24)}{block("82%")}</View>
          ))}
        </Animated.View>
      ) : Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Animated.View style={[styles.stack, { opacity }]}>
            <View style={styles.row}>
              {variant === "update" && block(42, 42)}
              <View style={styles.lines}>
                {block(variant === "update" ? "78%" : "36%", 16)}
                {variant === "update" && block("48%")}
              </View>
              {variant === "list" && block(16, 16)}
            </View>
            {block("100%")}
            {variant === "detail" && block("90%")}
            {variant === "detail" && index === 0 && block("96%")}
            {block(index % 2 ? "56%" : "72%")}
          </Animated.View>
        </View>
      ))}
    </View>
  );
  return fullScreen ? (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {content}
    </SafeAreaView>
  ) : content;
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: layout.gutter, overflow: "hidden", gap: spacing.lg },
  stack: { alignSelf: "stretch", gap: spacing.md },
  card: { borderRadius: radii.md, padding: spacing.md, borderWidth: 1 },
  row: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  lines: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: spacing.sm },
});
