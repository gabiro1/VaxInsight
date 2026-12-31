import { useMotionDisabled } from "./Motion";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GestureHandlerRootView, GestureDetector, Gesture } from "react-native-gesture-handler";
import { readAlertProfile } from "../utils/guestAlertProfile";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, ScrollView, View, Pressable, StyleSheet, useWindowDimensions } from "react-native";

import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { SettingsGroup, SettingsRow } from "./SettingsGroup";

export function GuestProfileMenu({ navigation, buttonStyle }) {
  const { colors } = useTheme();
  const { t, language } = useLanguage();
  const [enabled, setEnabled] = useState(false);
  const alertLabel = ({
    en: ["Turn on notifications", "Email notifications"],
    rw: ["Fungura amamenyesha", "Amamenyesha kuri imeli"],
    fr: ["Activer les notifications", "Notifications par courriel"],
  }[language] || ["Turn on notifications", "Email notifications"])[enabled ? 1 : 0];
  const { width, height } = useWindowDimensions();
  const reduced = useMotionDisabled();
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(false);
    return () => progress.stopAnimation();
  }, [width, height, progress]);

  function open() {
    readAlertProfile().then(profile => setEnabled(Boolean(profile?.verified))).catch(() => setEnabled(false));
    progress.setValue(0);
    setVisible(true);
  }

  function animate(opening, route) {
    Animated.timing(progress, {
      toValue: opening ? 1 : 0,
      duration: reduced ? 0 : opening ? 230 : 150,
      easing: opening ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished || opening) return;
      setVisible(false);
      if (route) navigation.navigate(route);
    });
  }

  const dismiss = () => animate(false);
  const drag = Gesture.Pan().runOnJS(true).activeOffsetY(8)
    .onUpdate(({ translationY }) => {
      if (!reduced) progress.setValue(1 - Math.min(1, Math.max(0, translationY / 360)));
    })
    .onFinalize(({ translationY, velocityY }, success) => {
      if (success && (translationY > 80 || velocityY > 850)) dismiss();
      else animate(true);
    });

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.profile}
        accessibilityState={{ expanded: visible }}
        hitSlop={10}
        onPress={open}
        style={buttonStyle}
      >
        <Ionicons color={colors.icon} name="person-outline" size={21} />
      </Pressable>
      {visible && (
        <Modal transparent statusBarTranslucent onShow={() => animate(true)} onRequestClose={dismiss}>
          <GestureHandlerRootView style={{ flex: 1 }}>
          <Pressable
            accessibilityLabel={t.close}
            accessibilityRole="button"
            onPress={dismiss}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          />
          <Animated.View
            accessibilityViewIsModal
            onAccessibilityEscape={dismiss}
            style={{
              position: "absolute",
              bottom: 0, left: 0, right: 0, maxHeight: height * 0.85,
              paddingHorizontal: 16, paddingBottom: insets.bottom + 16,
              backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24,
              opacity: progress,
              transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [320, 0] }) }],
            }}
          >
            <GestureDetector gesture={drag}>
              <View style={{ height: 48, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: colors.mutedText }} />
              </View>
            </GestureDetector>
            <ScrollView>
            <SettingsGroup>
              <SettingsRow icon="person-outline" label={t.profile} onPress={() => animate(false, "Account")} />
              <SettingsRow icon="notifications-outline" label={alertLabel} onPress={() => animate(false, "GuestNotifications")} />
              <SettingsRow icon="person-add-outline" label={t.createAccount} onPress={() => animate(false, "Register")} />
              <SettingsRow icon="log-in-outline" label={t.login} onPress={() => animate(false, "Login")} />
            </SettingsGroup>
            </ScrollView>
          </Animated.View>
          </GestureHandlerRootView>
        </Modal>
      )}
    </>
  );
}
