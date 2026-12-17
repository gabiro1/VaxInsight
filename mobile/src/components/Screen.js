import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../context/ThemeContext";
import { layout } from "../theme/tokens";

export function Screen({ children, scroll = false, keyboard = false, style, contentContainerStyle, edges }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.scroll, style, contentContainerStyle]}
      keyboardShouldPersistTaps={keyboard ? "handled" : undefined}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : <View style={[styles.content, style]}>{children}</View>;

  return (
    <SafeAreaView edges={edges || ["top", "bottom"]} style={styles.safeArea}>
      {keyboard ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.flex}
        >
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

export function ScreenGutter({ children, style }) {
  return <View style={[styles.gutter, style]}>{children}</View>;
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: { flex: 1 },
  content: {
    flex: 1,
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
  },
  scroll: {
    flexGrow: 1,
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    padding: layout.gutter,
    paddingBottom: layout.bottomInset,
    gap: 16,
  },
  gutter: {
    paddingHorizontal: layout.gutter,
  },
});
