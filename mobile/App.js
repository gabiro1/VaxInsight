import { ReturnSurvey } from "./src/components/Usage";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from "@expo-google-fonts/dm-sans";
import {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from "@expo-google-fonts/space-grotesk";

import { ChatConsentProvider } from "./src/context/ChatConsentContext";
import { ArticlePreviewProvider } from "./src/context/ArticlePreview";
import { AuthProvider } from "./src/context/AuthContext";
import { FontSizeProvider } from "./src/context/FontSizeContext";
import { LanguageProvider, useLanguage } from "./src/context/LanguageContext";
import { ThemeProvider } from "./src/context/ThemeContext";
import { ToastProvider } from "./src/context/ToastContext";
import { FullScreenLoader } from "./src/components/StateView";
import { InitializationFailureScreen } from "./src/screens/InitializationFailureScreen";
import { RootNavigator } from "./src/navigation/RootNavigator";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function FontBootstrap({ onRetry }) {
  const { t } = useLanguage();
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  if (fontError) return <InitializationFailureScreen onRetry={onRetry} />;
  if (!fontsLoaded) return <FullScreenLoader label={t.loading} />;

  return (
    <ToastProvider>
      <AuthProvider>
        <ChatConsentProvider>
          {__DEV__ ? <ArticlePreviewProvider><RootNavigator /></ArticlePreviewProvider> : <RootNavigator />}
          <ReturnSurvey />
        </ChatConsentProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default function App() {
  const [fontAttempt, setFontAttempt] = useState(0);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <LanguageProvider>
        <ThemeProvider>
          <FontSizeProvider>
            <FontBootstrap
              key={fontAttempt}
              onRetry={() => setFontAttempt((current) => current + 1)}
            />
          </FontSizeProvider>
        </ThemeProvider>
      </LanguageProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
