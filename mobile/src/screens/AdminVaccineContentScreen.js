import { Skeleton } from "../components/Skeleton";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { AdminAccessDenied, AdminCard, AdminHeader, ChoiceChip } from "../components/AdminComponents";
import { AppText } from "../components/AppText";
import { ErrorState } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { InputField, MultilineField } from "../components/InputField";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { StatusPill } from "../components/StatusPill";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { formatDate, getErrorMessage } from "../utils/errors";
import { getShadows, layout, radii, spacing, typography } from "../theme/tokens";

const initialForm = {
  sourceAuthority: "",
  sourceName: "",
  sourceUrl: "",
  sourceJurisdiction: "",
  language: "rw",
  category: "",
  title: "",
  summary: "",
  body: "",
  version: "1",
  status: "draft",
};

export function AdminVaccineContentScreen({ navigation }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const canManageContent = ["administrator", "reviewer"].includes(user?.role);
  const [form, setForm] = useState(initialForm);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formVisible, setFormVisible] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadManagedContent = useCallback(async () => {
    if (!canManageContent) return;
    setLoading(true);
    setError("");
    try {
      const result = await authenticatedRequest((token) => api.listAdminVaccineContent(token));
      setItems(Array.isArray(result) ? result : []);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setLoading(false);
    }
  }, [authenticatedRequest, canManageContent, t]);

  useEffect(() => {
    loadManagedContent();
  }, [loadManagedContent]);

  const importDrafts = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await authenticatedRequest((token) => api.importArticleDrafts(token));
      const count = Array.isArray(result) ? result.length : 0;
      setNotice(count ? `Imported ${count} article draft${count === 1 ? "" : "s"}.` : "Article drafts are already in the registry.");
      await loadManagedContent();
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setSaving(false);
    }
  };

  const updateField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const closeForm = () => {
    setForm({ ...initialForm });
    setEditingId(null);
    setFormVisible(false);
    setError("");
    setNotice("");
  };

  const startNewContent = () => {
    setForm({ ...initialForm });
    setEditingId(null);
    setFormVisible(true);
    setError("");
    setNotice("");
  };

  const editContent = (item) => {
    setEditingId(item.id);
    setFormVisible(true);
    setForm({
      sourceAuthority: item.source?.authority || "",
      sourceName: item.source?.name || "",
      sourceUrl: item.source?.url || "",
      sourceJurisdiction: item.source?.jurisdiction || "",
      language: item.language || "rw",
      category: item.category || "",
      title: item.title || "",
      summary: item.summary || "",
      body: item.body || "",
      version: String(item.version || 1),
      status: item.status || "draft",
    });
    setError("");
    setNotice("");
  };

  const confirmDelete = (item) => {
    Alert.alert(
      t.adminDeleteContentTitle,
      t.adminDeleteContentDescription,
      [
        { text: t.cancel, style: "cancel" },
        {
          text: t.adminDeleteContent,
          style: "destructive",
          onPress: async () => {
            setError("");
            setNotice("");
            try {
              await authenticatedRequest((token) => api.deleteVaccineContent(token, item.id));
              if (editingId === item.id) closeForm();
              setNotice(t.adminContentDeleted);
              await loadManagedContent();
            } catch (requestError) {
              setError(getErrorMessage(requestError, t));
            }
          },
        },
      ],
    );
  };

  const submit = async () => {
    const requiredFields = [
      "sourceAuthority",
      "sourceName",
      "sourceUrl",
      "sourceJurisdiction",
      "category",
      "title",
      "summary",
      "body",
      "version",
    ];
    if (requiredFields.some((field) => !String(form[field]).trim())) {
      setError(t.requiredField);
      return;
    }

    const version = Number(form.version);
    if (!Number.isInteger(version) || version < 1) {
      setError(t.contentVersion);
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
          source_authority: form.sourceAuthority.trim(),
          source_name: form.sourceName.trim(),
          source_url: form.sourceUrl.trim(),
          source_jurisdiction: form.sourceJurisdiction.trim(),
          language: form.language,
          category: form.category.trim(),
          title: form.title.trim(),
          summary: form.summary.trim(),
          body: form.body.trim(),
          version,
          status: form.status,
      };
      if (editingId) {
        await authenticatedRequest((token) => api.updateVaccineContent(token, editingId, payload));
        setNotice(`${t.adminContentUpdated}. ${t.contentCreatedDescription}`);
      } else {
        await authenticatedRequest((token) => api.createVaccineContent(token, payload));
        setNotice(`${t.contentCreated}. ${t.contentCreatedDescription}`);
      }
      setEditingId(null);
      setFormVisible(false);
      await loadManagedContent();
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setSaving(false);
    }
  };

  if (!canManageContent) return <AdminAccessDenied navigation={navigation} />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <AdminHeader description={t.adminContentIntro} navigation={navigation} title={t.adminContent} />
          {error ? <InlineNotice message={error} /> : null}
          {notice ? <InlineNotice message={notice} tone="success" /> : null}

          {formVisible ? (
            <AdminCard>
              <View style={styles.formHeading}>
                <View style={styles.iconCircle}><Ionicons color={colors.secondaryText} name="shield-checkmark-outline" size={23} /></View>
                <View style={styles.formCopy}>
                  <AppText variant="card">{editingId ? t.adminEditContent : t.adminAddContent}</AppText>
                  <AppText style={styles.helper}>{t.contentApprovalNote}</AppText>
                </View>
              </View>
              <SecondaryButton icon={<Ionicons color={colors.primaryAccent} name="arrow-back-outline" size={18} />} label={t.cancel} onPress={closeForm} />
              <AppText variant="section">{t.vaccineSource}</AppText>
              <InputField label={t.contentAuthority} onChangeText={(value) => updateField("sourceAuthority", value)} value={form.sourceAuthority} />
              <InputField label={t.contentSourceName} onChangeText={(value) => updateField("sourceName", value)} value={form.sourceName} />
              <InputField autoCapitalize="none" autoCorrect={false} keyboardType="url" label={t.contentSourceUrl} onChangeText={(value) => updateField("sourceUrl", value)} value={form.sourceUrl} />
              <InputField label={t.contentJurisdiction} onChangeText={(value) => updateField("sourceJurisdiction", value)} value={form.sourceJurisdiction} />

              <AppText variant="section">{t.contentLanguage}</AppText>
              <View style={styles.chipWrap}>
                <ChoiceChip label="Kinyarwanda" onPress={() => updateField("language", "rw")} selected={form.language === "rw"} />
                <ChoiceChip label="English" onPress={() => updateField("language", "en")} selected={form.language === "en"} />
                <ChoiceChip label="Fran?ais" onPress={() => updateField("language", "fr")} selected={form.language === "fr"} />
              </View>
              <InputField label={t.contentCategory} onChangeText={(value) => updateField("category", value)} value={form.category} />
              <InputField label={t.contentTitle} onChangeText={(value) => updateField("title", value)} value={form.title} />
              <MultilineField label={t.contentSummary} onChangeText={(value) => updateField("summary", value)} value={form.summary} />
              <MultilineField label={t.contentBody} onChangeText={(value) => updateField("body", value)} style={styles.bodyField} value={form.body} />
              <InputField keyboardType="number-pad" label={t.contentVersion} onChangeText={(value) => updateField("version", value.replace(/[^0-9]/g, ""))} value={form.version} />
              <AppText variant="section">{t.contentStatus}</AppText>
              <View style={styles.chipWrap}>
                <ChoiceChip label={t.draft} onPress={() => updateField("status", "draft")} selected={form.status === "draft"} />
                <ChoiceChip label={t.published} onPress={() => updateField("status", "published")} selected={form.status === "published"} />
              </View>
              <PrimaryButton icon={<Ionicons color={colors.primaryButtonText} name="save-outline" size={18} />} label={editingId ? t.adminUpdateContent : t.saveContent} loading={saving} onPress={submit} />
            </AdminCard>
          ) : (
            <View style={styles.publishedSection}>
              <PrimaryButton icon={<Ionicons color={colors.primaryButtonText} name="add-outline" size={19} />} label={t.adminAddContent} onPress={startNewContent} />
              <View style={{ gap: spacing.sm }}>
                <AppText variant="section">{t.adminManageContent}</AppText>
                <SecondaryButton label="Import article drafts" loading={saving} onPress={importDrafts} />
              </View>
              {error && !items.length ? <ErrorState actionLabel={t.retry} description={error} onRetry={loadManagedContent} title={t.genericError} /> : null}
              {loading && !items.length ? <Skeleton label={t.loading} /> : null}
              {!loading && !error && !items.length ? <AppText style={styles.helper}>{t.noManagedContent}</AppText> : null}
              {items.map((item) => (
                <View key={item.id} style={styles.contentCard}>
                  <View style={styles.contentTop}>
                    <View style={styles.contentIcon}><Ionicons color={colors.secondaryText} name="newspaper-outline" size={20} /></View>
                    <View style={styles.contentCopy}>
                      <AppText variant="card">{item.title}</AppText>
                      <AppText style={styles.meta}>{item.language?.toUpperCase()} ? {item.category} ? v{item.version} ? {item.status === "published" ? formatDate(item.published_at, language) : t.draft}</AppText>
                    </View>
                    <StatusPill label={item.status === "published" ? t.published : t.draft} tone={item.status === "published" ? "success" : "warning"} />
                  </View>
                  <AppText style={styles.summary}>{item.summary}</AppText>
                  <AppText style={styles.meta}>{item.source?.name}, {item.source?.authority}</AppText>
                  <View style={styles.contentActions}>
                    <Pressable accessibilityRole="button" onPress={() => editContent(item)} style={styles.actionButton}>
                      <Ionicons color={colors.secondaryText} name="create-outline" size={18} />
                      <AppText style={styles.actionLabel}>{t.adminEditContent}</AppText>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => confirmDelete(item)} style={styles.actionButton}>
                      <Ionicons color={colors.error} name="trash-outline" size={18} />
                      <AppText style={styles.actionLabel}>{t.adminDeleteContent}</AppText>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.xxl, gap: spacing.lg },
  formHeading: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, marginBottom: spacing.md },
  iconCircle: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary },
  formCopy: { flex: 1, gap: spacing.xs },
  helper: { color: colors.secondaryText, lineHeight: 20 },
  editingLabel: { color: colors.secondaryText, fontFamily: typography.family.bodySemibold },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  bodyField: { minHeight: 230 },
  publishedSection: { gap: spacing.md },
  contentCard: { padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface, gap: spacing.md, ...getShadows(colors).card },
  contentTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  contentIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary },
  contentCopy: { flex: 1, gap: spacing.xxs },
  summary: { color: colors.secondaryText, lineHeight: 21 },
  meta: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  contentActions: { flexDirection: "row", gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
  actionButton: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  actionLabel: { color: colors.accentText, fontFamily: typography.family.bodySemibold },
});
