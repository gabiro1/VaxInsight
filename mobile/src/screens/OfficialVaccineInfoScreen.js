import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { EmptyState, ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { LanguageSelector } from "../components/LanguageSelector";
import { PrimaryButton, SecondaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { formatDate, getPublicContentErrorMessage } from "../utils/errors";

export function OfficialVaccineInfoScreen({ navigation, route }) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const { user } = useAuth();
  const styles = createStyles(colors);
  const contentLanguage = language === "rw" ? "rw" : "en";
  const canManageContent = ["administrator", "reviewer"].includes(user?.role);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [sourceError, setSourceError] = useState("");
  const contentCategory = route?.params?.category || "";
  const isLearningMaterials = contentCategory === "learning_materials";

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const result = isLearningMaterials
          ? await api.listVaccineContent({
              language: contentLanguage,
              ...(contentCategory ? { category: contentCategory } : {}),
            })
          : await api.listVaxInfoKnowledge({
              ...(contentCategory ? { topic: contentCategory } : {}),
            });
        setItems(result || []);
      } catch (requestError) {
        setError(getPublicContentErrorMessage(requestError, t));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [contentCategory, contentLanguage, t],
  );

  useEffect(() => {
    load();
  }, [load]);

  const openSource = async (url) => {
    if (!url) return;
    setSourceError("");
    try {
      await Linking.openURL(url);
    } catch (error) {
      setSourceError(getErrorMessage(error, t));
    }
  };

  if (loading && !items.length) return <FullScreenLoader label={t.loading} />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            onRefresh={() => load(true)}
            refreshing={refreshing}
            tintColor={colors.orange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          navigation={navigation}
          right={<LanguageSelector />}
          title={isLearningMaterials ? t.learningMaterials : t.officialVaccineInfo}
        />

        <View style={styles.intro}>
          <AppText style={styles.description}>
            {isLearningMaterials ? t.learningMaterialsIntro : t.officialVaccineInfoIntro}
          </AppText>
          {!isLearningMaterials && canManageContent ? (
            <PrimaryButton
              icon={<Ionicons color={colors.primaryButtonText} name="add-outline" size={19} />}
              label={t.adminAddAnotherContent}
              onPress={() => navigation.navigate("AdminContent")}
            />
          ) : null}
        </View>

        {error && items.length ? <InlineNotice message={error} /> : null}
        {error && !items.length ? (
          <ErrorState
            actionLabel={t.retry}
            description={error}
            onRetry={() => load()}
            title={error === t.serviceUnavailable ? t.serviceUnavailable : t.genericError}
          />
        ) : null}
        {!error && !items.length ? (
          <EmptyState
            description={isLearningMaterials ? t.learningMaterialsEmptyDescription : t.officialVaccineInfoEmptyDescription}
            icon={isLearningMaterials ? "school-outline" : "shield-checkmark-outline"}
            title={isLearningMaterials ? t.learningMaterialsEmptyTitle : t.officialVaccineInfoEmptyTitle}
          />
        ) : null}
        {sourceError ? <InlineNotice message={sourceError} /> : null}

        <View style={styles.list}>
          {items.map((item) => (
            <View key={item.id} style={styles.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.title || item.vaccine}
                onPress={() => navigation.navigate(
                  "VaccineArticleDetail",
                  item.title ? { contentId: item.id } : { knowledge: item },
                )}
                style={({ pressed }) => [styles.articlePressable, pressed && styles.pressed]}
              >
                <View style={styles.cardHeading}>
                  <View style={styles.iconCircle}>
                    <Ionicons
                      color={colors.primaryAccent}
                      name={isLearningMaterials ? "school-outline" : "shield-checkmark-outline"}
                      size={22}
                    />
                  </View>
                  <View style={styles.headingCopy}>
                    <AppText variant="card">{item.title || item.vaccine}</AppText>
                    <AppText style={styles.category}>
                      {t.vaccineCategory}: {item.category || item.topic}
                    </AppText>
                  </View>
                </View>
                <AppText style={styles.summary}>{item.summary || item.detail}</AppText>
                {!item.title && item.practical_note ? <AppText style={styles.body}>{item.practical_note}</AppText> : null}
              </Pressable>
              <View style={styles.meta}>
                <AppText style={styles.metaText}>
                  {t.vaccineSource}: {item.source?.name || item.evidence_status || t.sourceLinkUnavailable}
                </AppText>
                {item.published_at || item.created_at ? <AppText style={styles.metaText}>
                  {t.publishedAt}: {formatDate(item.published_at || item.created_at, language)}
                </AppText> : null}
              </View>
              {item.source?.authority ? <AppText style={styles.authority}>
                {t.vaccineAuthority}: {item.source.authority}
              </AppText> : null}
              {(item.source?.url || item.source_urls) ? (
                <SecondaryButton label={t.openSourceLink} onPress={() => openSource((item.source?.url || item.source_urls).split("|")[0].trim())} />
              ) : (
                <AppText style={styles.authority}>{t.sourceLinkUnavailable}</AppText>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  scroll: {
    flexGrow: 1,
    padding: layout.gutter,
    paddingBottom: spacing.huge + 88,
    gap: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  intro: { marginTop: spacing.xl, gap: spacing.sm },
  description: { maxWidth: 370 },
  list: { gap: spacing.md },
  card: {
    padding: spacing.lg,
    borderRadius: radii.lg,
     backgroundColor: colors.surface,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
   articlePressable: { gap: spacing.md },
   pressed: { opacity: 0.82 },
   cardHeading: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.orangeLight,
    alignItems: "center",
    justifyContent: "center",
  },
  headingCopy: { flex: 1, gap: spacing.xxs },
  category: { color: colors.orange, fontSize: 12 },
   summary: { color: colors.primaryText, fontFamily: "DMSans_600SemiBold", lineHeight: 23 },
   body: { color: colors.secondaryText, lineHeight: 24 },
  meta: {
    gap: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaText: { color: colors.muted, fontSize: 12 },
  authority: { color: colors.muted, fontSize: 12 },
});
