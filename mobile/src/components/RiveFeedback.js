import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import Constants from "expo-constants";
import { useMotionDisabled } from "./Motion";

// Keep the receipt independent of the optional native renderer.
let runtime;
if (Platform.OS !== "web" && Constants.executionEnvironment !== "storeClient") {
  try {
    runtime = require("@rive-app/react-native");
  } catch {
    runtime = null;
  }
}

function Burst() {
  const { RiveView, useRive, useRiveFile } = runtime;
  const { riveFile } = useRiveFile(require("../../assets/confetti.riv"));
  const { riveViewRef, setHybridRef } = useRive();
  useEffect(() => {
    riveViewRef?.triggerInput("Trigger explosion");
  }, [riveViewRef]);
  if (!riveFile) return null;
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", top: 0, left: 0, right: 0, height: 300 }}>
      <RiveView file={riveFile} hybridRef={setHybridRef} stateMachineName="State Machine 1"
        autoPlay style={{ flex: 1 }} />
    </View>
  );
}

export function ReceiptBurst() {
  const disabled = useMotionDisabled();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), 2400);
    return () => clearTimeout(timer);
  }, []);
  return runtime && !expired && !disabled ? <Burst /> : null;
}

function ChatIcon({ fallback }) {
  const { RiveView, useRive, useRiveFile } = runtime;
  const { riveFile } = useRiveFile(require("../../assets/clean_icon_set.riv"));
  const { riveViewRef, setHybridRef } = useRive();
  useEffect(() => {
    riveViewRef?.setBooleanInputValue("active", true);
  }, [riveViewRef]);
  if (!riveFile) return fallback;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants"
      style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#111111" }}>
      <RiveView file={riveFile} hybridRef={setHybridRef} artboardName="CHAT"
        stateMachineName="CHAT_Interactivity" autoPlay style={{ flex: 1 }} />
    </View>
  );
}

export function ThinkingIcon({ children }) {
  const reduced = useMotionDisabled();
  return runtime && !reduced ? <ChatIcon fallback={children} /> : children;
}
