import { RevealScreen } from "../components/FeedbackMotion";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { formatErrorForLog } from "../utils/errors";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { ScreenHeader } from "../components/ScreenPrimitives";

const INBOX_KEY_PREFIX = "VaxInfo.notification_inbox";

function notificationFromEvent(event) {
  const request = event?.request;
  const content = request?.content || {};
  return {
    id: request?.identifier || `${Date.now()}-${Math.random()}`,
    title: content.title || "VaxInfo",
    body: content.body || "",
    receivedAt: new Date().toISOString(),
  };
}

export function NotificationInboxScreen({ navigation, modal = false, onClose, visible = true }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const insets = useSafeAreaInsets();
  const close = onClose || (() => navigation?.goBack());
  const inboxKey = user?.id ? `${INBOX_KEY_PREFIX}.${user.id}` : null;
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadedKey, setLoadedKey] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setLoadedKey(null);
    setLoadError("");
    setItems([]);
    if (!inboxKey) {
      setLoaded(true);
      return () => {
        active = false;
      };
    }

    AsyncStorage.getItem(inboxKey)
      .then((stored) => {
        if (!active) return;
        try {
          const parsed = stored ? JSON.parse(stored) : [];
          setItems(Array.isArray(parsed) ? parsed : []);
        } catch (error) {
          console.error(
            formatErrorForLog(
              error,
              "[VaxInfo] Notification inbox data is invalid:",
            ),
          );
          setLoadError("invalid");
          setItems([]);
        }
      })
      .catch((error) => {
        if (!active) return;
        console.error(
          formatErrorForLog(
            error,
            "[VaxInfo] Notification inbox could not be loaded:",
          ),
        );
        setLoadError("unavailable");
        setItems([]);
      })
      .finally(() => {
        if (active) {
          setLoadedKey(inboxKey);
          setLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, [inboxKey, loadAttempt]);

  useEffect(() => {
    if (loaded && !loadError && loadedKey === inboxKey && inboxKey) {
      AsyncStorage.setItem(inboxKey, JSON.stringify(items));
    }
  }, [inboxKey, items, loaded, loadedKey, loadError]);

  useEffect(() => {
    if (Platform.OS === "web" || !inboxKey) return undefined;

    const addNotification = (event) => {
      const item = notificationFromEvent(event);
      setItems((current) =>
        current.some((entry) => entry.id === item.id)
          ? current
          : [item, ...current].slice(0, 50),
      );
    };

    const receivedSubscription =
      Notifications.addNotificationReceivedListener(addNotification);
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        addNotification(response.notification);
      });

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response?.notification) addNotification(response.notification);
      })
      .catch((error) => {
        console.error(
          formatErrorForLog(
            error,
            "[VaxInfo] Could not load the last notification:",
          ),
        );
      });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [inboxKey]);

  if (!loaded) return <FullScreenLoader label={t.loading} />;

  const content = (
    <RevealScreen style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          navigation={navigation}
          onBack={close}
          right={modal ? (
            <Pressable accessibilityLabel={t.close} accessibilityRole="button" hitSlop={8} onPress={close}>
              <Ionicons color={colors.icon} name="close" size={25} />
            </Pressable>
          ) : null}
          showBack={!modal}
          title={t.notifications}
        />

        {loadError ? (
          <ErrorState
            actionLabel={t.retry}
            description={t.genericError}
            onRetry={() => setLoadAttempt((current) => current + 1)}
            title={t.genericError}
          />
        ) : items.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                color={colors.secondaryText}
                name="notifications-off-outline"
                size={28}
              />
            </View>
            <AppText variant="section" style={styles.emptyTitle}>
              {t.emptyTitle}
            </AppText>
            <AppText style={styles.emptyDescription}>
              {t.emptyDescription}
            </AppText>
          </View>
        ) : (
          <View style={styles.list}>
            {items.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemIcon}>
                  <Ionicons
                    color={colors.secondaryText}
                    name="notifications-outline"
                    size={20}
                  />
                </View>
                <View style={styles.itemCopy}>
                  <AppText style={styles.itemTitle}>{item.title}</AppText>
                  {item.body ? (
                    <AppText style={styles.itemBody}>{item.body}</AppText>
                  ) : null}
                  <AppText style={styles.itemDate}>
                    {new Date(item.receivedAt).toLocaleString()}
                  </AppText>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </RevealScreen>
  );

  if (!modal) return content;

  return (
    <Modal animationType="fade" onRequestClose={close} transparent visible={visible}>
      <View style={styles.modalBackdrop}>
        <Pressable accessibilityLabel={t.close} onPress={close} style={styles.backdrop} />
        <Pressable
          accessibilityViewIsModal
          onPress={(event) => event.stopPropagation()}
          style={[styles.modalCard, { marginTop: insets.top + spacing.xl }]}
        >
          {content}
        </Pressable>
      </View>
    </Modal>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    modalBackdrop: { flex: 1, alignItems: "flex-end", paddingHorizontal: layout.gutter, backgroundColor: colors.overlay },
    backdrop: { ...StyleSheet.absoluteFill },
    modalCard: { width: "100%", maxWidth: 380, height: "82%", borderRadius: radii.lg, overflow: "hidden", backgroundColor: colors.elevatedSurface, ...getShadows(colors).floating },
    scroll: {
      flexGrow: 1,
      padding: layout.gutter,
      paddingBottom: spacing.huge,
      gap: spacing.md,
    },
    emptyCard: {
      flex: 1,
      minHeight: 360,
      alignItems: "center",
      justifyContent: "center",
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      ...getShadows(colors).card,
    },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
      marginBottom: spacing.md,
    },
    emptyTitle: {
      color: colors.primaryText,
      textAlign: "center",
      marginBottom: spacing.xs,
    },
    emptyDescription: {
      color: colors.secondaryText,
      fontSize: 14,
      lineHeight: 20,
      textAlign: "center",
      maxWidth: 280,
    },
    list: { gap: spacing.sm },
    itemCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radii.md,
      backgroundColor: colors.surface,
      ...getShadows(colors).card,
    },
    itemIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
    },
    itemCopy: { flex: 1, gap: spacing.xs },
    itemTitle: { color: colors.primaryText, fontSize: 15, lineHeight: 20 },
    itemBody: { color: colors.secondaryText, fontSize: 14, lineHeight: 20 },
    itemDate: { color: colors.mutedText, fontSize: 12, lineHeight: 18 },
  });
