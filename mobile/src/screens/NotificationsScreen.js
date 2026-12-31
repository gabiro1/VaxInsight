import { RevealScreen } from "../components/FeedbackMotion";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { getErrorMessage } from "../utils/errors";
import { notificationDeviceStorageKey } from "../utils/notificationDevice";
import {
  getShadows,
  layout,
  radii,
  spacing,
  typography,
} from "../theme/tokens";

const FREQUENCY_OPTIONS = [
  { key: "hourly", label: "notificationFrequencyHourly" },
  { key: "daily", label: "notificationFrequencyDaily" },
  { key: "two_days", label: "notificationFrequencyTwoDays" },
  { key: "monthly", label: "notificationFrequencyMonthly" },
];

async function getPushToken() {
  if (
    Platform.OS === "web" ||
    (Platform.OS === "android" && Constants.appOwnership === "expo")
  ) {
    const error = new Error(
      "A native app build is required for push notifications",
    );
    error.code = "NOTIFICATIONS_NATIVE_BUILD_REQUIRED";
    throw error;
  }

  const permissions = await Notifications.getPermissionsAsync();
  let status = permissions.status;
  if (status !== "granted") {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== "granted") {
    const error = new Error("Notification permission was not granted");
    error.code = "NOTIFICATIONS_PERMISSION_DENIED";
    throw error;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("VaxInfo", {
      name: "VaxInfo",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ||
    Constants.easConfig?.projectId;
  if (!projectId) {
    const error = new Error("The Expo project ID is not configured");
    error.code = "NOTIFICATIONS_NATIVE_BUILD_REQUIRED";
    throw error;
  }

  const result = await Notifications.getExpoPushTokenAsync({ projectId });
  return result.data;
}

function getNotificationErrorMessage(error, t) {
  if (error?.code === "NOTIFICATIONS_NATIVE_BUILD_REQUIRED")
    return t.notificationsBuildRequired;
  if (error?.code === "NOTIFICATIONS_PERMISSION_DENIED")
    return t.notificationsPermissionDenied;
  if (error?.status === 404) return t.serviceUnavailable;
  return getErrorMessage(error, t);
}

export function NotificationsScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { authenticatedRequest, user } = useAuth();
  const styles = createStyles(colors);
  const deviceStorageKey = notificationDeviceStorageKey(user?.id);
  const [frequency, setFrequency] = useState("daily");
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [disabling, setDisabling] = useState(false);
  const [notice, setNotice] = useState("");

  const loadNotificationSettings = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [preferences, deviceId] = await Promise.all([
        authenticatedRequest((token) => api.getNotificationPreferences(token)),
        AsyncStorage.getItem(deviceStorageKey),
      ]);
      setFrequency(preferences?.frequency || "daily");
      setEnabled(Boolean(deviceId));
    } catch (error) {
      setLoadError(getNotificationErrorMessage(error, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, deviceStorageKey, t]);

  useEffect(() => {
    loadNotificationSettings();
  }, [loadNotificationSettings]);

  const enableNotifications = async () => {
    setRegistering(true);
    setNotice("");
    try {
      const pushToken = await getPushToken();
      const device = await authenticatedRequest((token) =>
        api.registerNotificationDevice(token, {
          token: pushToken,
          platform: Platform.OS,
        }),
      );
      await AsyncStorage.setItem(deviceStorageKey, device.id);
      setEnabled(true);
      setNotice(t.notificationsEnabledDescription);
    } catch (error) {
      setNotice(getNotificationErrorMessage(error, t));
    } finally {
      setRegistering(false);
    }
  };

  const updateFrequency = async (nextFrequency) => {
    if (nextFrequency === frequency || saving) return;
    const previousFrequency = frequency;
    setFrequency(nextFrequency);
    setSaving(true);
    setNotice("");
    try {
      const preferences = await authenticatedRequest((token) =>
        api.updateNotificationPreferences(token, { frequency: nextFrequency }),
      );
      setFrequency(preferences?.frequency || nextFrequency);
      setNotice(t.notificationFrequencySaved);
    } catch (error) {
      setFrequency(previousFrequency);
      setNotice(getNotificationErrorMessage(error, t));
    } finally {
      setSaving(false);
    }
  };

  const disableNotifications = async () => {
    if (disabling) return;
    setDisabling(true);
    setNotice("");
    try {
      const deviceId = await AsyncStorage.getItem(deviceStorageKey);
      if (deviceId) {
        try {
          await authenticatedRequest((token) =>
            api.deleteNotificationDevice(token, deviceId),
          );
        } catch (error) {
          if (error?.status !== 404) throw error;
        }
        await AsyncStorage.removeItem(deviceStorageKey);
      }
      setEnabled(false);
      setNotice(t.notificationsDisabledSuccess);
    } catch (error) {
      setNotice(getNotificationErrorMessage(error, t));
    } finally {
      setDisabling(false);
    }
  };

  if (loading) return <FullScreenLoader variant="detail" label={t.loading} />;

  if (loadError) {
    return (
      <RevealScreen style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <ScreenHeader navigation={navigation} title={t.notifications} />
          <ErrorState
            actionLabel={t.retry}
            description={loadError}
            onRetry={loadNotificationSettings}
            title={t.genericError}
          />
        </ScrollView>
      </RevealScreen>
    );
  }

  return (
    <RevealScreen style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader navigation={navigation} title={t.notifications} />

        <AppText style={styles.description}>
          {t.notificationDescription}
        </AppText>
        {notice ? <InlineNotice message={notice} /> : null}

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconCircle}>
              <Ionicons
                color={colors.secondaryText}
                name={enabled ? "notifications" : "notifications-off-outline"}
                size={22}
              />
            </View>
            <View style={styles.cardCopy}>
              <AppText variant="section" style={styles.cardTitle}>
                {t.pushNotifications}
              </AppText>
              <AppText style={styles.cardDescription}>
                {enabled ? t.notificationsEnabled : t.notificationsDisabled}
              </AppText>
            </View>
          </View>
          {enabled ? (
            <SecondaryButton
              label={t.disableNotifications}
              loading={disabling}
              onPress={disableNotifications}
            />
          ) : (
            <PrimaryButton
              label={t.enableNotifications}
              loading={registering}
              onPress={enableNotifications}
              icon={
                !registering ? (
                  <Ionicons
                    color={colors.primaryButtonText}
                    name="notifications-outline"
                    size={18}
                  />
                ) : null
              }
            />
          )}
        </View>

        <View style={styles.section}>
          <AppText style={styles.sectionLabel}>
            {(
              t.notificationFrequency || "Notification frequency"
            ).toUpperCase()}
          </AppText>
          <View style={styles.optionCard}>
            {FREQUENCY_OPTIONS.map((option) => {
              const selected = option.key === frequency;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={t[option.label]}
                  accessibilityState={{ checked: selected, disabled: saving }}
                  disabled={saving}
                  key={option.key}
                  onPress={() => updateFrequency(option.key)}
                  style={({ pressed }) => [
                    styles.optionRow,
                    pressed && styles.pressed,
                  ]}
                >
                  <AppText style={styles.optionLabel}>
                    {t[option.label]}
                  </AppText>
                  <View
                    style={[styles.radio, selected && styles.radioSelected]}
                  >
                    {selected ? <View style={styles.radioDot} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </RevealScreen>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    scroll: {
      flexGrow: 1,
      padding: layout.gutter,
      paddingBottom: spacing.huge,
      gap: spacing.md,
    },
    description: { color: colors.secondaryText, fontSize: 14, lineHeight: 20 },
    card: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      gap: spacing.md,
      ...getShadows(colors).card,
    },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    iconCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
    },
    cardCopy: { flex: 1, gap: spacing.xs },
    cardTitle: { color: colors.primaryText },
    cardDescription: {
      color: colors.secondaryText,
      fontSize: 14,
      lineHeight: 20,
    },
    section: { gap: spacing.xs },
    sectionLabel: {
      color: colors.mutedText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 11,
      letterSpacing: 0.7,
      marginLeft: spacing.sm,
    },
    optionCard: {
      overflow: "hidden",
      borderRadius: radii.md,
      backgroundColor: colors.surface,
      ...getShadows(colors).card,
    },
    loadingRow: {
      minHeight: 60,
      alignItems: "center",
      justifyContent: "center",
    },
    optionRow: {
      minHeight: 56,
      paddingHorizontal: spacing.md,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    optionLabel: { color: colors.primaryText, fontSize: 14, lineHeight: 20 },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    radioSelected: { borderColor: colors.primaryAccent },
    radioDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: colors.primaryAccent,
    },
    pressed: { opacity: 0.7 },
  });
