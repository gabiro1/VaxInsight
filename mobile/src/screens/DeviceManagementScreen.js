import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../api/client";
import { AppText } from "../components/AppText";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { InlineNotice } from "../components/InlineNotice";
import { DangerButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { Skeleton } from "../components/Skeleton";
import { EmptyState, ErrorState } from "../components/StateView";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { deviceCopy } from "../i18n/devices";
import { layout, radii, spacing } from "../theme/tokens";
import { getErrorMessage } from "../utils/errors";

const icons = { computer: "desktop-outline", tablet: "tablet-portrait-outline", mobile: "phone-portrait-outline" };

function deviceName(item, c) {
  return [c[item.device_type] || c.unknown, item.operating_system].filter(Boolean).join(" · ");
}

export function DeviceManagementScreen({ navigation }) {
  const { authenticatedRequest, revokeSession, signOutAll } = useAuth();
  const { colors } = useTheme();
  const { language, t } = useLanguage();
  const c = deviceCopy(language);
  const [rows, setRows] = useState(null);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState(null);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(null);
  const scroll = useRef(null);
  const pending = useRef(false);
  const generation = useRef(0);

  const load = useCallback(async () => {
    if (pending.current) return;
    const id = ++generation.current;
    setFailure("");
    setNotice(null);
    setRows(null);
    try {
      const result = await authenticatedRequest(api.listSessions);
      if (!Array.isArray(result)) throw new Error("Invalid device response");
      if (id === generation.current) setRows(result);
    } catch (error) {
      if (id === generation.current) setFailure(getErrorMessage(error, t));
    }
  }, [authenticatedRequest, t]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        generation.current++;
      };
    }, [load]),
  );

  const all = target === "all";
  const confirm = async () => {
    if (!target || pending.current) return;
    pending.current = true;
    scroll.current?.scrollTo({ y: 0, animated: false });
    setTarget(null);
    setNotice(null);
    setBusy(target);
    try {
      if (all) return await signOutAll();
      const result = await revokeSession(target.id);
      if (!result.current) {
        setRows((items) => items.filter((item) => item.id !== target.id));
        setNotice({ tone: "success", message: c.done });
      }
    } catch (error) {
      setNotice({ tone: "error", message: getErrorMessage(error, t) });
    } finally {
      pending.current = false;
      setBusy(null);
    }
  };

  const loading = !rows && !failure;
  return (
    <SafeAreaView style={[styles.page, { backgroundColor: colors.background }]}>
      <ScrollView ref={scroll} contentContainerStyle={styles.scroll}>
        <ScreenHeader
          navigation={navigation}
          title={c.title}
          right={
            <Pressable
              accessibilityLabel={c.refresh}
              accessibilityRole="button"
              disabled={!!busy || loading}
              onPress={load}
              style={styles.refresh}
            >
              <Ionicons
                name="refresh-outline"
                size={22}
                color={busy || loading ? colors.mutedText : colors.icon}
              />
            </Pressable>
          }
        />
        {loading && <Skeleton label={t.loading} count={2} variant="update" />}
        {!!failure && <ErrorState title={c.retry} description={failure} actionLabel={t.retry} onRetry={load} />}
        {notice && <InlineNotice {...notice} />}
        {rows?.length === 0 && <EmptyState title={c.empty} description={c.emptyHint} icon="desktop-outline" />}
        {rows?.length > 0 && (
          <>
            <AppText variant="supporting">{c.note}</AppText>
            <View
              accessibilityLabel={c.active}
              style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              {rows.map((item, index) => {
                const name = deviceName(item, c);
                const stamp = new Date(item.last_active).toLocaleString(language, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                });
                return (
                  <View
                    key={item.id}
                    style={[styles.row, { borderColor: colors.divider, borderTopWidth: index ? 1 : 0 }]}
                  >
                    <View style={[styles.icon, { backgroundColor: colors.surfaceSecondary }]}>
                      <Ionicons
                        name={icons[item.device_type] || "hardware-chip-outline"}
                        size={22}
                        color={colors.icon}
                      />
                    </View>
                    <View style={styles.copy}>
                      {item.current && (
                        <AppText variant="label" style={{ color: colors.success }}>
                          {c.current}
                        </AppText>
                      )}
                      <AppText variant="card">{name}</AppText>
                      {!!item.client_name && <AppText>{item.client_name}</AppText>}
                      <AppText variant="supporting">
                        {c.last} · {stamp}
                      </AppText>
                      <Pressable
                        accessibilityRole="button"
                        disabled={!!busy}
                        accessibilityLabel={[t.signOut, item.current && c.current, name, item.client_name, stamp]
                          .filter(Boolean)
                          .join(", ")}
                        onPress={() => setTarget(item)}
                        style={({ pressed }) => [styles.action, { opacity: pressed || busy ? 0.55 : 1 }]}
                      >
                        <AppText variant="label" style={{ color: colors.error }}>
                          {busy?.id === item.id ? t.loading : t.signOut}
                        </AppText>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}
        {!loading && (
          <DangerButton
            label={c.all}
            loading={busy === "all"}
            disabled={!!busy}
            onPress={() => setTarget("all")}
          />
        )}
      </ScrollView>
      <ConfirmDialog
        destructive
        visible={!!target}
        title={all ? c.allTitle : target?.current ? c.oneTitle : c.remoteTitle}
        description={
          all
            ? c.allDescription
            : target?.current
              ? c.oneDescription
              : target
                ? [
                    deviceName(target, c),
                    target.client_name,
                    new Date(target.last_active).toLocaleString(language),
                    c.remoteDescription,
                  ]
                    .filter(Boolean)
                    .join("\n")
                : ""
        }
        confirmLabel={all ? c.all : t.signOut}
        cancelLabel={t.cancel}
        onCancel={() => setTarget(null)}
        onConfirm={confirm}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: {
    width: "100%",
    alignSelf: "center",
    maxWidth: layout.maxContentWidth,
    padding: layout.gutter,
    gap: spacing.md,
  },
  refresh: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },
  group: { borderRadius: radii.lg, borderWidth: 1 },
  row: { flexDirection: "row", gap: spacing.sm, padding: spacing.md, paddingBottom: spacing.xs },
  icon: { width: 40, height: 40, borderRadius: radii.sm, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: spacing.xxs },
  action: { minHeight: layout.touchTarget, justifyContent: "center", alignSelf: "flex-start" },
});
