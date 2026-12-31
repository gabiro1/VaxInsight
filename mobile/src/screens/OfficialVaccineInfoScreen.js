import { RevealScreen } from "../components/FeedbackMotion";
import { SettingsRow } from "../components/SettingsGroup";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, RefreshControl, FlatList, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { PreviewControl, useArticlePreview } from "../context/ArticlePreview";
import { useAuth } from "../context/AuthContext";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { EmptyState, ErrorState, FullScreenLoader } from "../components/StateView";
import { InlineNotice } from "../components/InlineNotice";
import { LanguageSelector } from "../components/LanguageSelector";
import { PrimaryButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { formatDate, getPublicContentErrorMessage } from "../utils/errors";

export function OfficialVaccineInfoScreen({ navigation, route }) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const { user } = useAuth();
  const preview = useArticlePreview()?.articles;
  const styles = createStyles(colors);
  const contentLanguage = language === "rw" ? "rw" : "en";
  const articleLanguage = ["en", "rw", "fr"].includes(language) ? language : "en";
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
        const [library, editions] = await Promise.allSettled([
          isLearningMaterials
            ? api.listVaccineContent({ language: contentLanguage, category: contentCategory })
            : api.listVaxInfoKnowledge(contentCategory ? { topic: contentCategory } : {}),
          isLearningMaterials ? [] : api.listArticles(articleLanguage),
        ]);
        const guides = editions.value || [];
        if (library.status === "rejected" && (!guides.length || contentCategory)) throw library.reason;
        const result = library.value;
        const aliases = { tt: "tt-td", td: "tt-td", "tt/td": "tt-td", pentavalent: "dtp-hepb-hib",
          "measles-rubella": "mr", rotarix: "rotavirus", ervebo: "ebola" };
        const records = (result || []).map(row => {
          if (row.title) return row;
          const name = row.vaccine?.trim().toLowerCase();
          const guide = guides.find(g => g.slug === (aliases[name] || name));
          return guide ? { ...guide, evidence_status: guide.reviewed_by } : row;
        });
        setItems(contentCategory ? records : [...guides.map(g => ({
          ...g, category: g.language.toUpperCase(), evidence_status: g.reviewed_by,
        })), ...records.filter(row => !row.slug)]);
      } catch (requestError) {
        setError(getPublicContentErrorMessage(requestError, t));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [contentCategory, contentLanguage, articleLanguage, t],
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

  const reviewing = !contentCategory && !!preview;
  const visibleItems = reviewing ? preview : items;
  const noteIndex = visibleItems.findIndex(row => !row.slug && !row.title);
  const notesLabel = ({ rw: "Ingingo z’ubuzima", fr: "Fiches thématiques" })[language] || "Topic notes";
  if (!reviewing && isLearningMaterials && loading && !items.length) return <FullScreenLoader label={t.loading} />;

  return (
    <RevealScreen style={styles.safeArea}>
      <FlatList
        data={visibleItems}
        keyboardShouldPersistTaps="handled"
        keyExtractor={item => String(item.id)}
        initialNumToRender={5}
        windowSize={7}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            onRefresh={() => load(true)}
            refreshing={refreshing}
            tintColor={colors.orange}
          />
        }
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<>
        <ScreenHeader
          navigation={navigation}
          right={<LanguageSelector />}
          title={isLearningMaterials ? t.learningMaterials : t.officialVaccineInfo}
        />

        <View style={styles.intro}>
          <AppText style={styles.description}>
            {isLearningMaterials ? t.learningMaterialsIntro : t.officialVaccineInfoIntro}
          </AppText>
          {__DEV__ && !contentCategory && <PreviewControl />}
          {!reviewing && !isLearningMaterials && canManageContent ? (
            <PrimaryButton
              icon={<Ionicons color={colors.primaryButtonText} name="add-outline" size={19} />}
              label={t.adminAddAnotherContent}
              onPress={() => navigation.navigate("AdminContent")}
            />
          ) : null}
        </View>

        {!reviewing && loading && !items.length && <AppText>{t.loading}</AppText>}
        {!reviewing && error && items.length ? <InlineNotice message={error} /> : null}
        {!reviewing && error && !items.length ? (
          <ErrorState
            actionLabel={t.retry}
            description={error}
            onRetry={() => load()}
            title={error === t.serviceUnavailable ? t.serviceUnavailable : t.genericError}
          />
        ) : null}
        {!reviewing && !loading && !error && !items.length ? (
          <EmptyState
            description={isLearningMaterials ? t.learningMaterialsEmptyDescription : t.officialVaccineInfoEmptyDescription}
            icon={isLearningMaterials ? "school-outline" : "shield-checkmark-outline"}
            title={isLearningMaterials ? t.learningMaterialsEmptyTitle : t.officialVaccineInfoEmptyTitle}
          />
        ) : null}
        {sourceError ? <InlineNotice message={sourceError} /> : null}

        </>}
        renderItem={({ item, index }) => (<>
            {index === noteIndex && <AppText variant="section" style={{ marginBottom: spacing.md }}>{notesLabel}</AppText>}
            <View key={item.id} style={styles.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.title || item.vaccine}
                onPress={() => navigation.navigate(
                  "VaccineArticleDetail",
                  item.slug ? { slug: item.slug, preview: reviewing } : item.title ? { contentId: item.id } : { knowledge: item },
                )}
                style={({ pressed }) => [styles.articlePressable, pressed && styles.pressed]}
              >
                <View style={styles.cardHeading}>
                  <View style={styles.iconCircle}>
                    <Ionicons
                      color={colors.icon}
                      name={isLearningMaterials ? "school-outline" : "shield-checkmark-outline"}
                      size={22}
                    />
                  </View>
                  <View style={styles.headingCopy}>
                    <AppText variant="card">{item.title || item.vaccine}</AppText>
                    <AppText style={styles.category}>
                      {item.slug ? [item.slug.toUpperCase(), item.language.toUpperCase(), item.reading_minutes + " min"].join("  ·  ") : t.vaccineCategory + ": " + (item.category || item.topic)}
                    </AppText>
                  </View>
                </View>
                <AppText style={styles.summary}>{item.summary || item.detail}</AppText>
                {!item.title && item.practical_note ? <AppText style={styles.body}>{item.practical_note}</AppText> : null}
              </Pressable>
              {item.slug ? <AppText style={styles.metaText}>
                {reviewing ? "Draft · Medical review pending" : item.reviewed_by}
              </AppText> : <View style={styles.meta}>
                <AppText style={styles.metaText}>
                  {t.vaccineSource}: {item.source?.name || item.evidence_status || t.sourceLinkUnavailable}
                </AppText>
                {item.published_at || item.created_at ? <AppText style={styles.metaText}>
                  {t.publishedAt}: {formatDate(item.published_at || item.created_at, language)}
                </AppText> : null}
              </View>}
              {item.source?.authority ? <AppText style={styles.authority}>
                {t.vaccineAuthority}: {item.source.authority}
              </AppText> : null}
              {item.slug ? null : (item.source?.url || item.source_urls) ? (
                <SettingsRow icon="link-outline" trailing="open-outline" label={t.openSourceLink} onPress={() => openSource((item.source?.url || item.source_urls).split("|")[0].trim())} />
              ) : (
                <AppText style={styles.authority}>{t.sourceLinkUnavailable}</AppText>
              )}
            </View>
        </>)}
      />
    </RevealScreen>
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
  intro: { gap: spacing.sm },
  description: { color: colors.secondaryText, fontSize: 14, lineHeight: 20 },

  card: {
    padding: spacing.md,
    borderRadius: radii.md,
     backgroundColor: colors.surface,
    gap: spacing.md,
    ...getShadows(colors).card,
  },
   articlePressable: { gap: spacing.md },
   pressed: { opacity: 0.82 },
   cardHeading: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  headingCopy: { flex: 1, gap: spacing.xxs },
  category: { color: colors.secondaryText, fontSize: 12 },
   summary: { color: colors.primaryText, fontSize: 15, lineHeight: 22 },
   body: { color: colors.secondaryText, fontSize: 14, lineHeight: 21 },
  meta: {
    gap: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaText: { color: colors.muted, fontSize: 12 },
  authority: { color: colors.muted, fontSize: 12 },
});
