import { Skeleton } from "../components/Skeleton";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getPublicContentErrorMessage } from "../utils/errors";
import { getShadows, layout, radii, spacing } from "../theme/tokens";
import { AppText } from "../components/AppText";
import { EmptyState, ErrorState } from "../components/StateView";
import { LanguageSelector } from "../components/LanguageSelector";
import { TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function ResourcesScreen({ navigation }) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const { user } = useAuth();
  const styles = createStyles(colors);
  const contentLanguage = language === "rw" ? "rw" : "en";
  const isReviewer = user?.role === "reviewer";
  const canAskQuestion =
    !user || ["community_member", "chw", "reviewer"].includes(user.role);
  const [learningMaterials, setLearningMaterials] = useState([]);
  const [learningMaterialsLoading, setLearningMaterialsLoading] =
    useState(true);
  const [learningMaterialsError, setLearningMaterialsError] = useState("");
  const reviewerGuidanceSteps = [
    t.reviewerGuidanceStepOne,
    t.reviewerGuidanceStepTwo,
    t.reviewerGuidanceStepThree,
    t.reviewerGuidanceStepFour,
  ];

  const loadLearningMaterials = useCallback(async () => {
    setLearningMaterialsLoading(true);
    setLearningMaterialsError("");
    try {
      const result = await api.listVaccineContent({
        language: contentLanguage,
        category: "learning_materials",
      });
      setLearningMaterials(Array.isArray(result) ? result : []);
    } catch (requestError) {
      setLearningMaterials([]);
      setLearningMaterialsError(getPublicContentErrorMessage(requestError, t));
    } finally {
      setLearningMaterialsLoading(false);
    }
  }, [contentLanguage, t]);

  useEffect(() => {
    loadLearningMaterials();
  }, [loadLearningMaterials]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={t.resources} />

        <View style={styles.intro}>
          <AppText style={styles.description}>{t.resourcesIntro}</AppText>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.officialVaccineInfo}
          onPress={() => navigation.navigate("VaccineInfo")}
          style={({ pressed }) => [
            styles.featureCard,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.featureIcon}>
            <Ionicons
              color={colors.secondaryText}
              name="shield-checkmark-outline"
              size={25}
            />
          </View>
          <View style={styles.cardCopy}>
            <AppText variant="card">{t.officialVaccineInfo}</AppText>
            <AppText style={styles.cardDescription}>
              {t.officialVaccineInfoIntro}
            </AppText>
            <View style={styles.cardAction}>
              <AppText style={styles.actionLabel}>
                {t.browseVaccineUpdates}
              </AppText>
            </View>
          </View>
        </Pressable>

        {canAskQuestion ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.askQuestion}
            onPress={() => navigation.navigate("QuestionComposer")}
            style={({ pressed }) => [
              styles.featureCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.featureIcon, styles.questionIcon]}>
              <Ionicons
                color={colors.secondaryText}
                name="help-circle-outline"
                size={25}
              />
            </View>
            <View style={styles.cardCopy}>
              <AppText variant="card">{t.askQuestion}</AppText>
              <AppText style={styles.cardDescription}>
                {t.vaccineQuestionsIntro}
              </AppText>
              <View style={styles.cardAction}>
                <AppText style={styles.actionLabel}>{t.askQuestion}</AppText>
              </View>
            </View>
          </Pressable>
        ) : null}

        {!isReviewer ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.newNarrative}
            onPress={() => navigation.navigate("NarrativeComposer")}
            style={({ pressed }) => [
              styles.featureCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.featureIcon}>
              <Ionicons
                color={colors.secondaryText}
                name="document-text-outline"
                size={25}
              />
            </View>
            <View style={styles.cardCopy}>
              <AppText variant="card">{t.newNarrative}</AppText>
              <AppText style={styles.cardDescription}>
                {t.narrativeIntro}
              </AppText>
              <View style={styles.cardAction}>
                <AppText style={styles.actionLabel}>{t.newNarrative}</AppText>
              </View>
            </View>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.approvedNarratives}
          onPress={() => navigation.navigate("ApprovedNarratives")}
          style={({ pressed }) => [
            styles.featureCard,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.featureIcon}>
            <Ionicons
              color={colors.secondaryText}
              name="checkmark-circle-outline"
              size={25}
            />
          </View>
          <View style={styles.cardCopy}>
            <AppText variant="card">{t.approvedNarratives}</AppText>
            <AppText style={styles.cardDescription}>
              {t.approvedNarrativesIntro}
            </AppText>
            <View style={styles.cardAction}>
              <AppText style={styles.actionLabel}>
                {t.approvedNarratives}
              </AppText>
            </View>
          </View>
        </Pressable>

        {learningMaterials.length ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.learningMaterials}
            onPress={() =>
              navigation.navigate("VaccineInfo", {
                category: "learning_materials",
              })
            }
            style={({ pressed }) => [
              styles.featureCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.featureIcon, styles.learningMaterialsIcon]}>
              <Ionicons
                color={colors.secondaryText}
                name="school-outline"
                size={25}
              />
            </View>
            <View style={styles.cardCopy}>
              <AppText variant="card">{t.learningMaterials}</AppText>
              <AppText style={styles.cardDescription}>
                {t.learningMaterialsIntro}
              </AppText>
              <View style={styles.cardAction}>
                <AppText style={styles.actionLabel}>
                  {t.viewLearningMaterials}
                </AppText>
              </View>
            </View>
          </Pressable>
        ) : null}
        {learningMaterialsError ? (
          <ErrorState
            actionLabel={t.retry}
            description={learningMaterialsError}
            onRetry={loadLearningMaterials}
            title={
              learningMaterialsError === t.serviceUnavailable
                ? t.serviceUnavailable
                : t.genericError
            }
          />
        ) : null}
        {learningMaterialsLoading ? (
          <Skeleton label={t.loading} count={3} />
        ) : null}
        {!isReviewer &&
        !learningMaterialsLoading &&
        !learningMaterialsError &&
        !learningMaterials.length ? (
          <EmptyState
            description={t.learningResourcesEmptyDescription}
            icon="school-outline"
            title={t.learningResourcesEmptyTitle}
          />
        ) : null}

        {isReviewer ? (
          <>
            <View style={styles.learningSection}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    color={colors.secondaryText}
                    name="school-outline"
                    size={22}
                  />
                </View>
                <View style={styles.cardCopy}>
                  <AppText variant="section">{t.reviewerGuidanceTitle}</AppText>
                  <AppText style={styles.cardDescription}>
                    {t.reviewerGuidanceIntro}
                  </AppText>
                </View>
              </View>
              <View style={styles.guidanceList}>
                {reviewerGuidanceSteps.map(step => (
                  <AppText key={step} style={styles.guidanceText}>{step}</AppText>
                ))}
              </View>
            </View>
            <View style={styles.infoCard}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    color={colors.secondaryText}
                    name="help-circle-outline"
                    size={22}
                  />
                </View>
                <View style={styles.cardCopy}>
                  <AppText variant="section">{t.helpSupportTitle}</AppText>
                  <AppText style={styles.cardDescription}>
                    {t.helpSupportUnavailableDescription}
                  </AppText>
                </View>
              </View>
            </View>
            <View style={styles.infoCard}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    color={colors.secondaryText}
                    name="information-circle-outline"
                    size={22}
                  />
                </View>
                <View style={styles.cardCopy}>
                  <AppText variant="section">{t.aboutVaxInfoTitle}</AppText>
                  <AppText style={styles.cardDescription}>
                    {t.aboutVaxInfoDescription}
                  </AppText>
                </View>
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    scroll: {
      flexGrow: 1,
      padding: layout.gutter,
      paddingBottom: spacing.huge + 88,
      gap: spacing.md,
    },
    intro: { marginTop: spacing.xl, gap: spacing.sm, marginBottom: spacing.sm },
    description: { color: colors.secondaryText, maxWidth: 370, lineHeight: 23 },
    featureCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.md,
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      ...getShadows(colors).card,
    },
    featureIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
    },
    questionIcon: { backgroundColor: colors.surfaceSecondary },
    learningMaterialsIcon: { backgroundColor: colors.surfaceSecondary },
    cardCopy: { flex: 1, gap: spacing.xs },
    cardDescription: { color: colors.secondaryText, lineHeight: 21 },
    cardAction: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    actionLabel: {
      color: colors.secondaryText,
      fontFamily: "DMSans_600SemiBold",
      fontSize: 14,
    },
    learningSection: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.sm,
    },
    infoCard: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.sm,
    },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
    },
    sectionIcon: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSecondary,
    },
    guidanceList: { gap: spacing.md, marginTop: spacing.sm },
    guidanceText: { color: colors.primaryText, lineHeight: 21 },
    pressed: { opacity: 0.82 },
  });
