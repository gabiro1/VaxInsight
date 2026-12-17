import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useCallback, useEffect } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import { api } from "../api/client";
import { guestQuestionCopy } from "../utils/guestQuestion";
import { humanCopy, mayAsk, mayReview } from "../utils/humanQuestions";
import { privateCopy, staffRole } from "../utils/privateFactCheck";
import { faqCopy } from "../utils/faq";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import {
  formatDate,
  getErrorMessage,
  workflowError,
  getPublicContentErrorMessage,
  ownerNarrativeStatusLabel,
  ownerNarrativeTone,
  reviewStatusLabel,
} from "../utils/errors";
import { loadAllReviewerAssignments } from "../utils/reviewer";
import {
  getShadows,
  layout,
  radii,
  spacing,
  typography,
} from "../theme/tokens";
import { AppText } from "../components/AppText";
import { BrandMark } from "../components/BrandMark";
import { InlineNotice } from "../components/InlineNotice";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { ProfileMenu } from "../components/ProfileMenu";
import { StatusPill } from "../components/StatusPill";
import { EmptyState, ErrorState } from "../components/StateView";

function PlatformMetric({ colors, icon, label, value, suffix = "", styles }) {
  return (
    <View style={styles.platformMetric}>
      <View style={styles.platformMetricTop}>
        <View style={styles.platformMetricIcon}>
          <Ionicons color={colors.primaryAccent} name={icon} size={24} />
        </View>
      </View>
      <AppText
        style={styles.platformMetricValue}
      >{`${value ?? 0}${suffix}`}</AppText>
      <AppText style={styles.platformMetricLabel}>{label}</AppText>
    </View>
  );
}

export function HomeScreen({ navigation }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user, refreshProfile } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [recentNarratives, setRecentNarratives] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState("");
  const [ownerSnapshot, setOwnerSnapshot] = useState(null);
  const personalSummary = user?.id && ownerSnapshot?.owner === user.id ? ownerSnapshot.summary : null;
  const [personalSummaryLoading, setPersonalSummaryLoading] = useState(false);
  const [personalSummaryError, setPersonalSummaryError] = useState("");
  const [vaccineContent, setVaccineContent] = useState([]);
  const [vaccineLoading, setVaccineLoading] = useState(true);
  const [vaccineError, setVaccineError] = useState("");
  const [adminSummary, setAdminSummary] = useState(null);
  const [adminSummaryLoading, setAdminSummaryLoading] = useState(false);
  const [adminSummaryError, setAdminSummaryError] = useState("");
  const [reviewerAssignments, setReviewerAssignments] = useState([]);
  const [reviewerLoading, setReviewerLoading] = useState(true);
  const [reviewerError, setReviewerError] = useState("");
  const [profileMenuVisible, setProfileMenuVisible] = useState(false);
  const contentLanguage = language === "rw" ? "rw" : "en";

  const canManageNarratives = [
    "community_member",
    "chw",
    "reviewer",
    "administrator",
  ].includes(user?.role);
  const isAdmin = user?.role === "administrator";
  const showOwnerActivity = mayAsk(user);
  const isChw = user?.role === "chw";
  const isReviewer = user?.role === "reviewer";

  const loadRecentNarratives = useCallback(async () => {
    if (!canManageNarratives || isChw || isReviewer) return;
    setRecentLoading(true);
    setRecentError("");
    try {
      const page = await authenticatedRequest((token) =>
        api.listNarratives(token, { page: 1, page_size: 3 }),
      );
      setRecentNarratives((page?.items || []).slice(0, 3));
    } catch (requestError) {
      setRecentError(getErrorMessage(requestError, t));
    } finally {
      setRecentLoading(false);
    }
  }, [authenticatedRequest, canManageNarratives, isChw, isReviewer, t]);

  const loadReviewerWorkload = useCallback(async () => {
    if (!isReviewer) return;
    setReviewerLoading(true);
    setReviewerError("");
    try {
      const assignments =
        await loadAllReviewerAssignments(authenticatedRequest);
      setReviewerAssignments(assignments);
    } catch (requestError) {
      setReviewerError(getErrorMessage(requestError, t));
    } finally {
      setReviewerLoading(false);
    }
  }, [authenticatedRequest, isReviewer, t]);

  const loadPersonalSummary = useCallback(async () => {
    if (!showOwnerActivity) return;
    setPersonalSummaryLoading(true);
    if (isChw) setRecentLoading(true);
    setPersonalSummaryError("");
    if (isChw) setRecentError("");
    try {
      const result = isReviewer
        ? { activity: await authenticatedRequest(token => api.getOwnerQuestionCounts(token)) }
        : await authenticatedRequest(token => api.getPersonalDashboardSummary(token));
      setOwnerSnapshot({ owner: user.id, summary: result });
      if (isChw) setRecentNarratives(result?.recent_narratives || []);
    } catch (requestError) {
      const message = workflowError(requestError, t);
      setPersonalSummaryError(message);
      if (isChw) setRecentError(message);
    } finally {
      setPersonalSummaryLoading(false);
      if (isChw) setRecentLoading(false);
    }
  }, [authenticatedRequest, isChw, isReviewer, showOwnerActivity, t, user?.id]);

  useEffect(() => navigation.addListener("focus", loadPersonalSummary), [navigation, loadPersonalSummary]);

  const loadVaccineContent = useCallback(async () => {
    setVaccineLoading(true);
    setVaccineError("");
    try {
      const result = await api.listVaccineContent({
        language: contentLanguage,
      });
      setVaccineContent((Array.isArray(result) ? result : []).slice(0, 1));
    } catch (requestError) {
      setVaccineError(getPublicContentErrorMessage(requestError, t));
    } finally {
      setVaccineLoading(false);
    }
  }, [contentLanguage, t]);

  const loadAdminSummary = useCallback(async () => {
    if (!isAdmin) return;
    setAdminSummaryLoading(true);
    setAdminSummaryError("");
    try {
      const result = await authenticatedRequest((token) =>
        api.getAdminDashboardSummary(token),
      );
      setAdminSummary(result);
    } catch (requestError) {
      setAdminSummaryError(getErrorMessage(requestError, t));
    } finally {
      setAdminSummaryLoading(false);
    }
  }, [authenticatedRequest, isAdmin, t]);

  useEffect(() => {
    loadRecentNarratives();
    loadReviewerWorkload();
    loadPersonalSummary();
    loadVaccineContent();
    loadAdminSummary();
  }, [
    loadAdminSummary,
    loadPersonalSummary,
    loadRecentNarratives,
    loadReviewerWorkload,
    loadVaccineContent,
  ]);

  const refresh = async () => {
    setRefreshing(true);
    setError("");
    try {
      await Promise.all([
        refreshProfile(),
        loadPersonalSummary(),
        isReviewer
            ? loadReviewerWorkload()
            : canManageNarratives && !isChw
              ? loadRecentNarratives()
              : Promise.resolve(),
        loadVaccineContent(),
        isAdmin ? loadAdminSummary() : Promise.resolve(),
      ]);
    } catch (requestError) {
      setError(getErrorMessage(requestError, t));
    } finally {
      setRefreshing(false);
    }
  };

  const displayName =
    user?.full_name || user?.email?.split("@")[0] || "VaxInfo";
  const reviewerSummary = reviewerAssignments.reduce(
    (summary, assignment) => {
      const status = assignment.review_status;
      if (status === "pending") summary.pending += 1;
      if (status === "in_review") summary.inReview += 1;
      if (status === "reviewed") summary.reviewed += 1;
      if (status === "requires_escalation") summary.escalated += 1;
      return summary;
    },
    { pending: 0, inReview: 0, reviewed: 0, escalated: 0 },
  );
  const recentReviewerAssignments = [...reviewerAssignments]
    .sort(
      (left, right) =>
        new Date(right.updated_at || right.assigned_at).getTime() -
        new Date(left.updated_at || left.assigned_at).getTime(),
    )
    .slice(0, 3);

  if (!user) {
    return (
      <GuestHome
        colors={colors}
        language={language}
        navigation={navigation}
        refreshing={refreshing}
        retry={loadVaccineContent}
        styles={styles}
        t={t}
        vaccineContent={vaccineContent}
        vaccineError={vaccineError}
        vaccineLoading={vaccineLoading}
        onRefresh={refresh}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            onRefresh={refresh}
            refreshing={refreshing}
            tintColor={colors.orange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <BrandMark compact />
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.profile}
              hitSlop={10}
              onPress={() => setProfileMenuVisible(true)}
              style={styles.headerIcon}
            >
              <Ionicons color={colors.ink} name="person-outline" size={21} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.notifications}
              hitSlop={10}
              onPress={() => navigation.navigate("Notifications")}
              style={styles.headerIcon}
            >
              <Ionicons
                color={colors.ink}
                name="notifications-outline"
                size={21}
              />
            </Pressable>
          </View>
        </View>
        <View style={[styles.heroCopy, isChw && styles.chwHeroCopy]}>
          {user?.role === "administrator" ? (
            <>
              <AppText style={styles.adminEyebrow}>
                {t.adminDashboardLabel}
              </AppText>
              <AppText accessibilityRole="header" variant="title">
                {t.adminWelcomePrefix} {displayName}
              </AppText>
              <AppText style={styles.description}>
                {t.adminWelcomeDescription}
              </AppText>
            </>
          ) : isChw ? (
            <>
              <AppText style={styles.chwEyebrow}>{t.chwHeroEyebrow}</AppText>
              <AppText accessibilityRole="header" variant="title">
                {t.chwWelcomePrefix} {displayName}!
              </AppText>
              <AppText style={styles.chwDescription}>
                {t.chwHeroDescription}
              </AppText>
            </>
          ) : (
            <>
              <AppText style={styles.eyebrow}>{t.accountHome}</AppText>
              <AppText accessibilityRole="header" variant="title">
                {displayName}
              </AppText>
              <AppText style={styles.description}>
                {t.accountHomeDescription}
              </AppText>
            </>
          )}
        </View>

        {error ? <InlineNotice message={error} /> : null}

        {user?.role === "administrator" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.viewDashboard}
            onPress={() => navigation.navigate("Admin")}
            style={({ pressed }) => [
              styles.adminOverviewCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.adminOverviewCopy}>
              <View style={styles.adminOverviewPill}>
                <AppText style={styles.adminOverviewPillText}>
                  {t.adminOverview}
                </AppText>
              </View>
              <AppText variant="card" style={styles.adminOverviewTitle}>
                {t.adminOverviewTitle}
              </AppText>
              <AppText style={styles.adminOverviewDescription}>
                {t.adminOverviewDescription}
              </AppText>
              <View style={styles.adminOverviewAction}>
                <AppText style={styles.adminOverviewActionText}>
                  {t.viewDashboard}
                </AppText>
                <Ionicons
                  color={colors.primaryAccent}
                  name="arrow-forward"
                  size={18}
                />
              </View>
            </View>
            <View style={styles.adminGraphic}>
              <View style={styles.adminGraphicRing} />
              <Ionicons
                color={colors.workspaceText}
                name="people-outline"
                size={64}
              />
              <View style={styles.adminGraphicBadge}>
                <Ionicons
                  color={colors.primaryButtonText}
                  name="checkmark"
                  size={22}
                />
              </View>
            </View>
          </Pressable>
        ) : isChw ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.newNarrative}
            onPress={() => navigation.navigate("NarrativeComposer")}
            style={({ pressed }) => [
              styles.chwHeroCard,
              pressed && styles.pressed,
            ]}
          >
            <LinearGradient
              colors={["#171311", "#251914", "#110F0E"]}
              end={{ x: 1, y: 0.8 }}
              start={{ x: 0, y: 0.2 }}
              style={styles.chwHeroGradient}
            >
              <View style={styles.chwHeroContent}>
                <View style={styles.chwRolePill}>
                  <Ionicons
                    color={colors.inverseText}
                    name="shield-checkmark"
                    size={16}
                  />
                  <AppText style={styles.chwRolePillText}>
                    {t.chwRoleLabel}
                  </AppText>
                </View>
                <AppText variant="card" style={styles.chwHeroTitle}>
                  {t.chwHeroTitle}
                </AppText>
                <AppText style={styles.chwHeroCardDescription}>
                  {t.chwHeroCardDescription}
                </AppText>
                <View style={styles.chwHeroAction}>
                  <View style={styles.chwHeroActionIcon}>
                    <Ionicons color={colors.inverseText} name="add" size={22} />
                  </View>
                  <AppText style={styles.chwHeroActionText}>
                    {t.newNarrative}
                  </AppText>
                  <Ionicons
                    color={colors.inverseText}
                    name="arrow-forward"
                    size={19}
                  />
                </View>
              </View>
              <View style={styles.chwHeroGraphic}>
                <View style={styles.chwHeroGlow} />
                <Image
                  accessibilityIgnoresInvertColors
                  source={require("../../assets/chw-worker-hero.png")}
                  style={styles.chwHeroImage}
                />
              </View>
            </LinearGradient>
          </Pressable>
        ) : isReviewer ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.reviewerHeroAction}
            onPress={() => navigation.navigate("ReviewQueue")}
            style={({ pressed }) => [
              styles.reviewerHeroCard,
              pressed && styles.pressed,
            ]}
          >
            <LinearGradient
              colors={["#171311", "#251914", "#110F0E"]}
              end={{ x: 1, y: 0.8 }}
              start={{ x: 0, y: 0.2 }}
              style={styles.reviewerHeroGradient}
            >
              <View style={styles.reviewerHeroContent}>
                <View style={styles.reviewerWorkspacePill}>
                  <AppText style={styles.reviewerWorkspacePillText}>
                    {t.reviewerWorkspaceLabel}
                  </AppText>
                </View>
                <AppText variant="card" style={styles.reviewerHeroTitle}>
                  {t.reviewerHeroTitle}
                </AppText>
                <AppText style={styles.reviewerHeroDescription}>
                  {t.reviewerHeroDescription}
                </AppText>
                <View style={styles.reviewerHeroAction}>
                  <AppText style={styles.reviewerHeroActionText}>
                    {t.reviewerHeroAction}
                  </AppText>
                  <Ionicons
                    color={colors.inverseText}
                    name="arrow-forward"
                    size={19}
                  />
                </View>
              </View>
              <View style={styles.reviewerHeroGraphic}>
                <Image
                  accessibilityIgnoresInvertColors
                  source={require("../../assets/reviewer-health-expert.png")}
                  resizeMode="contain"
                  style={styles.reviewerHeroImage}
                />
              </View>
            </LinearGradient>
          </Pressable>
        ) : (
          <View style={styles.workspaceCard}>
            <View style={styles.workspaceHeader}>
              <View style={styles.workspaceIcon}>
                <Ionicons
                  color={colors.success}
                  name="sparkles-outline"
                  size={22}
                />
              </View>
              <AppText variant="card" style={styles.workspaceTitle}>
                {t.workspaceTitle}
              </AppText>
            </View>
            <AppText style={styles.workspaceDescription}>
              {t.workspaceDescription}
            </AppText>
            <View style={styles.ruleRow}>
              <Ionicons
                color={colors.success}
                name="shield-checkmark-outline"
                size={18}
              />
              <AppText style={styles.ruleText}>
                {t.accessPermissionNote}
              </AppText>
            </View>
          </View>
        )}

        {mayAsk(user) && <SecondaryButton label={humanCopy(language).ask} onPress={() => navigation.navigate("AskHuman")} />}
        {mayAsk(user) && <SecondaryButton label={t.myQuestions} onPress={() => navigation.navigate("QuestionList")} />}
        {mayReview(user) && <SecondaryButton label={faqCopy(language).review} onPress={()=>navigation.navigate("ReviewFaqs")}/>}
        {mayReview(user) && <SecondaryButton label={humanCopy(language).queue} onPress={() => navigation.navigate("HumanQueue")} />}
        {staffRole(user) && <SecondaryButton label={privateCopy(language).title} onPress={() => navigation.navigate("PrivateFactChecks")} />}

        {isChw || isReviewer ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.analysisInsights}
            onPress={() => navigation.navigate("AnalysisInsights")}
            style={({ pressed }) => [
              styles.analysisShortcut,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.analysisShortcutIcon}>
              <Ionicons
                color={colors.primaryAccent}
                name="analytics-outline"
                size={23}
              />
            </View>
            <View style={styles.analysisShortcutCopy}>
              <AppText variant="card">{t.analysisInsights}</AppText>
              <AppText style={styles.analysisShortcutDescription}>
                {t.analysisWorkspaceIntro}
              </AppText>
            </View>
            <Ionicons color={colors.mutedText} name="arrow-forward" size={19} />
          </Pressable>
        ) : null}

        {showOwnerActivity ? (
          <View style={styles.personalActivitySection}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleCopy}>
                <AppText variant="section">{t.ownerActivityTitle}</AppText>
                <AppText style={styles.sectionDescription}>
                  {isReviewer ? t.ownerQuestionsDescription : t.ownerActivityDescription}
                </AppText>
              </View>
              {personalSummaryLoading ? (
                <ActivityIndicator color={colors.orange} />
              ) : null}
            </View>
            {personalSummaryError ? (
              <InlineNotice message={personalSummaryError} />
            ) : null}
            {personalSummary ? (
              <View style={styles.platformMetricGrid}>
                {!isReviewer && <>
                <PlatformMetric
                  colors={colors}
                  icon="document-text-outline"
                  label={t.ownerNarrativeTotal}
                  styles={styles}
                  value={personalSummary.activity?.submitted}
                />
                <PlatformMetric
                  colors={colors}
                  icon="time-outline"
                  label={t.ownerUnderReview}
                  styles={styles}
                  value={personalSummary.activity?.under_review}
                />
                <PlatformMetric
                  colors={colors}
                  icon="checkmark-circle-outline"
                  label={t.ownerReviewed}
                  styles={styles}
                  value={personalSummary.activity?.reviewed}
                />
                </>}
                {Number.isInteger(personalSummary.activity?.approved_private_replies) && (
                  <PlatformMetric colors={colors} styles={styles} icon="chatbubble-outline"
                    label={t.ownerApproved} value={personalSummary.activity.approved_private_replies} />
                )}
                {Number.isInteger(personalSummary.activity?.resolved_private_narratives) && (
                  <PlatformMetric colors={colors} styles={styles} icon="checkmark-circle-outline"
                    label={privateCopy(language).resolvedCount} value={personalSummary.activity.resolved_private_narratives} />
                )}
                {Number.isInteger(personalSummary.activity?.pending_human_questions) && (
                  <PlatformMetric colors={colors} styles={styles} icon="chatbubble-outline"
                    label={t.ownerQuestionsPending} value={personalSummary.activity.pending_human_questions} />
                )}
                {Number.isInteger(personalSummary.activity?.answered_human_questions) && (
                  <PlatformMetric colors={colors} styles={styles} icon="chatbubble-outline"
                    label={t.ownerQuestionsAnswered} value={personalSummary.activity.answered_human_questions} />
                )}
              </View>
            ) : null}
          </View>
        ) : null}

        {isReviewer ? (
          <View style={styles.reviewerSection}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleCopy}>
                <AppText variant="section">{t.assignedWorkload}</AppText>
                <AppText style={styles.sectionDescription}>
                  {t.assignedWorkloadDescription}
                </AppText>
              </View>
              {reviewerLoading ? (
                <ActivityIndicator color={colors.orange} />
              ) : null}
            </View>
            {reviewerError ? <InlineNotice message={reviewerError} /> : null}
            {!reviewerLoading && !reviewerError ? (
              <>
                <View style={styles.platformMetricGrid}>
                  <PlatformMetric
                    colors={colors}
                    icon="clipboard-outline"
                    label={t.assignedNarratives}
                    styles={styles}
                    value={reviewerAssignments.length}
                  />
                  <PlatformMetric
                    colors={colors}
                    icon="time-outline"
                    label={t.pendingReviews}
                    styles={styles}
                    value={reviewerSummary.pending}
                  />
                  <PlatformMetric
                    colors={colors}
                    icon="create-outline"
                    label={t.inProgressReviews}
                    styles={styles}
                    value={reviewerSummary.inReview}
                  />
                  <PlatformMetric
                    colors={colors}
                    icon="checkmark-circle-outline"
                    label={t.completedReviews}
                    styles={styles}
                    value={reviewerSummary.reviewed}
                  />
                  <PlatformMetric
                    colors={colors}
                    icon="warning-outline"
                    label={t.escalatedNarratives}
                    styles={styles}
                    value={reviewerSummary.escalated}
                  />
                </View>
                <View style={styles.reviewerActivitySection}>
                  <View style={styles.sectionHeader}>
                    <AppText variant="section">
                      {t.recentReviewActivity}
                    </AppText>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t.openAssignments}
                      hitSlop={8}
                      onPress={() => navigation.navigate("ReviewQueue")}
                      style={styles.viewAll}
                    >
                      <AppText style={styles.viewAllLabel}>{t.viewAll}</AppText>
                      <Ionicons
                        color={colors.orange}
                        name="arrow-forward"
                        size={16}
                      />
                    </Pressable>
                  </View>
                  {!recentReviewerAssignments.length ? (
                    <AppText style={styles.recentEmpty}>
                      {t.noAssignmentsDescription}
                    </AppText>
                  ) : null}
                  <View style={styles.recentList}>
                    {recentReviewerAssignments.map((assignment) => (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          assignment.narrative?.content || t.reviewDetails
                        }
                        key={assignment.id}
                        onPress={() =>
                          navigation.navigate("ReviewDetail", {
                            assignmentId: assignment.id,
                          })
                        }
                        style={({ pressed }) => [
                          styles.recentCard,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.recentCardTop}>
                          <StatusPill
                            label={reviewStatusLabel(
                              assignment.review_status,
                              t,
                            )}
                            tone={
                              assignment.review_status === "requires_escalation"
                                ? "warning"
                                : assignment.review_status === "reviewed"
                                  ? "success"
                                  : "accent"
                            }
                          />
                          <Ionicons
                            color={colors.muted}
                            name="chevron-forward"
                            size={18}
                          />
                        </View>
                        <AppText numberOfLines={2} style={styles.recentContent}>
                          {assignment.narrative?.content || t.reviewDetails}
                        </AppText>
                        <AppText style={styles.recentMeta}>
                          {t.updatedAt}:{" "}
                          {formatDate(
                            assignment.updated_at || assignment.assigned_at,
                            language,
                          )}
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </>
            ) : null}
          </View>
        ) : null}

        {isAdmin ? (
          <View style={styles.platformSection}>
            <View style={styles.platformHeader}>
              <AppText variant="section">{t.platformOverview}</AppText>
              <AppText style={styles.platformPeriod}>{t.last30Days}</AppText>
            </View>
            {adminSummaryLoading && !adminSummary ? (
              <ActivityIndicator color={colors.primaryAccent} />
            ) : null}
            {adminSummaryError ? (
              <InlineNotice message={adminSummaryError} />
            ) : null}
            {adminSummary ? (
              <View style={styles.platformMetricGrid}>
                <PlatformMetric
                  colors={colors}
                  icon="document-text-outline"
                  label={t.totalNarratives}
                  styles={styles}
                  value={adminSummary.platform?.total_narratives}
                />
                <PlatformMetric
                  colors={colors}
                  icon="people-outline"
                  label={t.activeUsers}
                  styles={styles}
                  value={adminSummary.platform?.active_users}
                />
                <PlatformMetric
                  colors={colors}
                  icon="checkmark-circle-outline"
                  label={t.reviewCompletion}
                  styles={styles}
                  suffix="%"
                  value={adminSummary.platform?.review_completion_rate}
                />
                <PlatformMetric
                  colors={colors}
                  icon="shield-checkmark-outline"
                  label={t.trustedInfoRate}
                  styles={styles}
                  suffix="%"
                  value={adminSummary.platform?.trusted_info_rate}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.updatesSection}>
          <View style={styles.sectionHeader}>
            <AppText variant="section">{t.vaccineUpdates}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.seeAll}
              hitSlop={8}
              onPress={() => navigation.navigate("VaccineInfo")}
              style={styles.viewAll}
            >
              <AppText style={styles.viewAllLabel}>{t.seeAll}</AppText>
              <Ionicons color={colors.orange} name="arrow-forward" size={16} />
            </Pressable>
          </View>
          {vaccineLoading ? <ActivityIndicator color={colors.orange} /> : null}
          {vaccineError ? <InlineNotice message={vaccineError} /> : null}
          {!vaccineLoading && !vaccineError && !vaccineContent.length ? (
            <AppText style={styles.recentEmpty}>
              {t.officialVaccineInfoEmptyDescription}
            </AppText>
          ) : null}
          {!vaccineLoading && !vaccineError && vaccineContent.length ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={vaccineContent[0].title}
              onPress={() =>
                navigation.navigate("VaccineArticleDetail", {
                  contentId: vaccineContent[0].id,
                })
              }
              style={({ pressed }) => [
                styles.updateCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.updateHeader}>
                <View style={styles.updateIcon}>
                  <Ionicons
                    color={colors.orange}
                    name="newspaper-outline"
                    size={21}
                  />
                </View>
                <View style={styles.updateCopy}>
                  <AppText variant="card">{vaccineContent[0].title}</AppText>
                  <AppText style={styles.updateMeta}>
                    {vaccineContent[0].source?.name} ·{" "}
                    {formatDate(vaccineContent[0].published_at, language)}
                  </AppText>
                </View>
              </View>
              <AppText style={styles.updateSummary}>
                {vaccineContent[0].summary}
              </AppText>
            </Pressable>
          ) : null}
        </View>

        {canManageNarratives && !isReviewer ? (
          <View style={styles.recentSection}>
            <View style={styles.sectionHeader}>
              <AppText variant="section">
                {isChw ? t.myRecentSubmissions : t.recentNarratives}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.viewAll}
                hitSlop={8}
                onPress={() => navigation.navigate("NarrativeList")}
                style={styles.viewAll}
              >
                <AppText style={styles.viewAllLabel}>{t.viewAll}</AppText>
                <Ionicons
                  color={colors.orange}
                  name="arrow-forward"
                  size={16}
                />
              </Pressable>
            </View>
            {recentLoading ? <ActivityIndicator color={colors.orange} /> : null}
            {recentError ? <InlineNotice message={recentError} /> : null}
            {!recentLoading && !recentError && !recentNarratives.length ? (
              <AppText style={styles.recentEmpty}>
                {t.noNarrativesDescription}
              </AppText>
            ) : null}
            {!recentLoading && !recentError && recentNarratives.length ? (
              <View style={styles.recentList}>
                {recentNarratives.map((narrative) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={narrative.content}
                    key={narrative.id}
                    onPress={() =>
                      navigation.navigate("NarrativeDetail", {
                        narrativeId: narrative.id,
                      })
                    }
                    style={({ pressed }) => [
                      styles.recentCard,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.recentCardTop}>
                      <StatusPill
                        label={ownerNarrativeStatusLabel(narrative, t)}
                        tone={ownerNarrativeTone(narrative)}
                      />
                      <Ionicons
                        color={colors.muted}
                        name="chevron-forward"
                        size={18}
                      />
                    </View>
                    <AppText numberOfLines={2} style={styles.recentContent}>
                      {narrative.content}
                    </AppText>
                    <View style={styles.recentMetaRow}>
                      <AppText style={styles.recentMeta}>
                        {t.version} {narrative.version}
                      </AppText>
                      <AppText style={styles.recentMeta}>
                        {formatDate(
                          narrative.updated_at || narrative.submitted_at,
                          language,
                        )}
                      </AppText>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {isChw ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.resources}
            onPress={() => navigation.navigate("Resources")}
            style={({ pressed }) => [
              styles.resourcesShortcut,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.resourcesShortcutIcon}>
              <Ionicons
                color={colors.primaryAccent}
                name="library-outline"
                size={23}
              />
            </View>
            <View style={styles.resourcesShortcutCopy}>
              <AppText variant="card">{t.learningResources}</AppText>
              <AppText style={styles.resourcesShortcutDescription}>
                {t.learningResourcesShortcut}
              </AppText>
            </View>
            <Ionicons color={colors.mutedText} name="arrow-forward" size={19} />
          </Pressable>
        ) : null}

        {user?.role === "reviewer" ? (
          <View style={styles.workflowActions}>
            <SecondaryButton
              label={t.reviewQueue}
              onPress={() => navigation.navigate("ReviewQueue")}
            />
          </View>
        ) : null}

        {user?.role === "administrator" ? (
          <View style={styles.adminSection}>
            <AppText variant="section">{t.admin}</AppText>
            <AppText style={styles.questionDescription}>{t.adminIntro}</AppText>
            <PrimaryButton
              label={t.adminDashboard}
              onPress={() => navigation.navigate("Admin")}
            />
            <SecondaryButton
              label={t.adminInviteStaff}
              onPress={() => navigation.navigate("AdminInvite")}
            />
            <SecondaryButton
              label={t.adminManageContent}
              onPress={() => navigation.navigate("AdminContent")}
            />
          </View>
        ) : null}
      </ScrollView>
      <ProfileMenu
        navigation={navigation}
        onClose={() => setProfileMenuVisible(false)}
        user={user}
        visible={profileMenuVisible}
      />
    </SafeAreaView>
  );
}

function GuestHome({
  colors,
  language,
  navigation,
  onRefresh,
  refreshing,
  retry,
  styles,
  t,
  vaccineContent,
  vaccineError,
  vaccineLoading,
}) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            onRefresh={onRefresh}
            refreshing={refreshing}
            tintColor={colors.orange}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <BrandMark compact />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.moreNavLabel}
            hitSlop={10}
            onPress={() => navigation.navigate("More")}
            style={styles.headerIcon}
          >
            <Ionicons
              color={colors.ink}
              name="ellipsis-horizontal-circle-outline"
              size={21}
            />
          </Pressable>
        </View>

        <View style={styles.heroCopy}>
          <AppText style={styles.eyebrow}>VaxInfo</AppText>
          <AppText accessibilityRole="header" variant="title">
            {t.publicHomeTitle}
          </AppText>
          <AppText style={styles.description}>
            {t.publicHomeDescription}
          </AppText>
        </View>

        <View style={styles.guestActions}>
          <SecondaryButton label={guestQuestionCopy(language).title} onPress={() => navigation.navigate("GuestExpertQuestion")} />
          <PrimaryButton
            icon={
              <Ionicons
                color={colors.primaryButtonText}
                name="help-circle-outline"
                size={19}
              />
            }
            label={t.askQuestion}
            onPress={() => navigation.navigate("QuestionComposer")}
          />
          <SecondaryButton
            label={t.shareExperience}
            onPress={() => navigation.navigate("NarrativeComposer")}
          />
        </View>

        <View style={styles.updatesSection}>
          <View style={styles.sectionHeader}>
            <AppText variant="section">{t.vaccineUpdates}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.seeAll}
              hitSlop={8}
              onPress={() => navigation.navigate("VaccineInfo")}
              style={styles.viewAll}
            >
              <AppText style={styles.viewAllLabel}>{t.seeAll}</AppText>
              <Ionicons color={colors.orange} name="arrow-forward" size={16} />
            </Pressable>
          </View>
          {vaccineLoading ? <ActivityIndicator color={colors.orange} /> : null}
          {vaccineError && vaccineContent.length ? (
            <InlineNotice message={vaccineError} />
          ) : null}
          {vaccineError && !vaccineContent.length ? (
            <ErrorState
              actionLabel={t.retry}
              description={vaccineError}
              onRetry={retry}
              title={
                vaccineError === t.serviceUnavailable
                  ? t.serviceUnavailable
                  : t.genericError
              }
            />
          ) : null}
          {!vaccineLoading && !vaccineError && !vaccineContent.length ? (
            <EmptyState
              description={t.officialVaccineInfoEmptyDescription}
              icon="newspaper-outline"
              title={t.officialVaccineInfoEmptyTitle}
            />
          ) : null}
          {!vaccineLoading && vaccineContent.length ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={vaccineContent[0].title}
              onPress={() =>
                navigation.navigate("VaccineArticleDetail", {
                  contentId: vaccineContent[0].id,
                })
              }
              style={({ pressed }) => [
                styles.updateCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.updateHeader}>
                <View style={styles.updateIcon}>
                  <Ionicons
                    color={colors.orange}
                    name="newspaper-outline"
                    size={21}
                  />
                </View>
                <View style={styles.updateCopy}>
                  <AppText variant="card">{vaccineContent[0].title}</AppText>
                  <AppText style={styles.updateMeta}>
                    {vaccineContent[0].source?.name} ·{" "}
                    {formatDate(vaccineContent[0].published_at, language)}
                  </AppText>
                </View>
              </View>
              <AppText style={styles.updateSummary}>
                {vaccineContent[0].summary}
              </AppText>
            </Pressable>
          ) : null}
        </View>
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
      gap: spacing.lg,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerActions: { flexDirection: "row", gap: spacing.xs },
    headerIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      ...getShadows(colors).card,
    },
    heroCopy: { marginTop: spacing.xl },
    eyebrow: {
      color: colors.orange,
      fontFamily: typography.family.bodyBold,
      fontSize: 12,
      letterSpacing: 1.4,
      marginBottom: spacing.xs,
    },
    adminEyebrow: {
      color: colors.primaryAccent,
      fontFamily: typography.family.bodyBold,
      fontSize: 13,
      letterSpacing: 1.1,
      marginBottom: spacing.xs,
    },
    description: { marginTop: spacing.sm, maxWidth: 350 },
    chwHeroCopy: { marginTop: spacing.lg },
    chwEyebrow: {
      color: colors.orange,
      fontFamily: typography.family.bodyBold,
      fontSize: 12,
      letterSpacing: 0.5,
      marginBottom: spacing.xs,
    },
    chwDescription: {
      color: colors.secondaryText,
      fontSize: 17,
      lineHeight: 24,
      marginTop: spacing.xs,
      maxWidth: 350,
    },
    chwHeroCard: {
      minHeight: 252,
      borderRadius: radii.lg,
      overflow: "hidden",
      ...getShadows(colors).card,
    },
    chwHeroGradient: {
      flex: 1,
      minHeight: 252,
      flexDirection: "row",
      overflow: "hidden",
      position: "relative",
    },
    chwHeroContent: {
      flex: 1,
      padding: spacing.lg,
      paddingRight: spacing.sm,
      zIndex: 2,
    },
    chwRolePill: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.pill,
      backgroundColor: colors.orange,
    },
    chwRolePillText: {
      color: colors.inverseText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 14,
    },
    chwHeroTitle: {
      color: colors.inverseText,
      fontSize: 22,
      lineHeight: 28,
      marginTop: spacing.lg,
      maxWidth: 205,
    },
    chwHeroCardDescription: {
      color: colors.workspaceSecondary,
      fontSize: 14,
      lineHeight: 20,
      marginTop: spacing.xs,
      maxWidth: 208,
    },
    chwHeroAction: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      marginTop: spacing.lg,
      paddingRight: spacing.sm,
      borderRadius: radii.pill,
      backgroundColor: colors.orange,
    },
    chwHeroActionIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.24)",
    },
    chwHeroActionText: {
      color: colors.inverseText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 14,
    },
    chwHeroGraphic: {
      width: 142,
      alignSelf: "stretch",
      position: "relative",
      justifyContent: "flex-end",
      marginRight: -spacing.xs,
    },
    chwHeroGlow: {
      position: "absolute",
      width: 156,
      height: 156,
      borderRadius: 78,
      backgroundColor: "rgba(160, 73, 31, 0.28)",
      top: 14,
      left: -10,
    },
    chwHeroImage: {
      position: "absolute",
      width: 222,
      height: 270,
      right: -30,
      bottom: -10,
    },
    reviewerHeroCard: {
      minHeight: 252,
      borderRadius: radii.lg,
      overflow: "hidden",
      ...getShadows(colors).card,
    },
    reviewerHeroGradient: {
      flex: 1,
      minHeight: 252,
      flexDirection: "row",
      overflow: "hidden",
      position: "relative",
    },
    reviewerHeroContent: {
      flex: 1,
      maxWidth: 246,
      padding: spacing.lg,
      paddingRight: spacing.sm,
      zIndex: 2,
    },
    reviewerWorkspacePill: {
      alignSelf: "flex-start",
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.pill,
      backgroundColor: colors.orange,
    },
    reviewerWorkspacePillText: {
      color: colors.inverseText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 13,
    },
    reviewerHeroTitle: {
      color: colors.inverseText,
      fontSize: 22,
      lineHeight: 28,
      marginTop: spacing.lg,
      maxWidth: 212,
    },
    reviewerHeroDescription: {
      color: colors.workspaceSecondary,
      fontSize: 14,
      lineHeight: 20,
      marginTop: spacing.xs,
      maxWidth: 212,
    },
    reviewerHeroAction: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      marginTop: spacing.lg,
      paddingHorizontal: spacing.md,
      minHeight: 44,
      borderRadius: radii.pill,
      backgroundColor: colors.orange,
    },
    reviewerHeroActionText: {
      color: colors.inverseText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 14,
    },
    reviewerHeroGraphic: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      width: 155,
      zIndex: 1,
    },
    reviewerHeroImage: {
      position: "absolute",
      width: 260,
      height: 260,
      right: -60,
      bottom: -8,
    },
    workspaceCard: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.workspaceSurface,
      ...getShadows(colors).card,
    },
    workspaceHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    workspaceIcon: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.whiteScrim,
      alignItems: "center",
      justifyContent: "center",
    },
    workspaceTitle: { color: colors.workspaceText, flex: 1 },
    workspaceDescription: {
      color: colors.workspaceSecondary,
      marginTop: spacing.md,
    },
    ruleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      marginTop: spacing.lg,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.whiteScrim,
    },
    ruleText: { color: colors.workspaceSecondary, fontSize: 12, flex: 1 },
    adminOverviewCard: {
      minHeight: 246,
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.workspaceSurface,
      flexDirection: "row",
      overflow: "hidden",
      ...getShadows(colors).card,
    },
    adminOverviewCopy: { flex: 1, zIndex: 1 },
    adminOverviewPill: {
      alignSelf: "flex-start",
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.pill,
      backgroundColor: colors.primaryAccent,
    },
    adminOverviewPillText: {
      color: colors.primaryButtonText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 14,
    },
    adminOverviewTitle: {
      color: colors.workspaceText,
      marginTop: spacing.lg,
      maxWidth: 250,
    },
    adminOverviewDescription: {
      color: colors.workspaceSecondary,
      marginTop: spacing.sm,
      maxWidth: 250,
      lineHeight: 21,
    },
    adminOverviewAction: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    adminOverviewActionText: {
      color: colors.primaryAccent,
      fontFamily: typography.family.bodyBold,
      fontSize: 15,
    },
    adminGraphic: {
      width: 116,
      alignItems: "center",
      justifyContent: "center",
      marginRight: -spacing.sm,
    },
    adminGraphicRing: {
      position: "absolute",
      width: 150,
      height: 150,
      borderRadius: 75,
      borderWidth: 2,
      borderColor: colors.whiteScrim,
      transform: [{ rotate: "28deg" }],
    },
    adminGraphicBadge: {
      position: "absolute",
      top: 37,
      right: 3,
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primaryAccent,
      alignItems: "center",
      justifyContent: "center",
    },
    platformSection: { gap: spacing.md },
    platformHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    platformPeriod: { color: colors.secondaryText, fontSize: 14 },
    platformMetricGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    platformMetric: {
      flex: 1,
      minWidth: 140,
      minHeight: 136,
      padding: spacing.md,
      borderRadius: radii.md,
      backgroundColor: colors.surface,
      gap: spacing.xs,
      ...getShadows(colors).card,
    },
    platformMetricTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    platformMetricIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.accentBackground,
      alignItems: "center",
      justifyContent: "center",
    },
    platformMetricValue: {
      marginTop: spacing.xs,
      fontFamily: typography.family.display,
      fontSize: 28,
      lineHeight: 32,
      color: colors.primaryText,
    },
    platformMetricLabel: {
      color: colors.secondaryText,
      fontSize: 13,
      lineHeight: 18,
    },
    recentSection: { gap: spacing.md },
    personalActivitySection: { gap: spacing.md },
    sectionTitleCopy: { flex: 1, gap: spacing.xxs },
    sectionDescription: {
      color: colors.secondaryText,
      fontSize: 13,
      lineHeight: 18,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    viewAll: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xxs,
    },
    viewAllLabel: {
      color: colors.orange,
      fontFamily: typography.family.bodySemibold,
      fontSize: 13,
    },
    updatesSection: { gap: spacing.md },
    updateCard: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      gap: spacing.md,
      ...getShadows(colors).card,
    },
    updateHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
    },
    updateIcon: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.orangeLight,
      alignItems: "center",
      justifyContent: "center",
    },
    updateCopy: { flex: 1, gap: spacing.xxs },
    updateMeta: { color: colors.muted, fontSize: 12 },
    updateSummary: { color: colors.secondaryText, lineHeight: 22 },
    guestActions: { gap: spacing.sm },
    questionDescription: { color: colors.secondaryText, lineHeight: 22 },
    recentList: { gap: spacing.sm },
    recentCard: {
      padding: spacing.md,
      borderRadius: radii.md,
      backgroundColor: colors.surface,
      gap: spacing.sm,
      ...getShadows(colors).card,
    },
    reviewerSection: { gap: spacing.md },
    reviewerActivitySection: { gap: spacing.md },
    pressed: { opacity: 0.82 },
    recentCardTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    recentContent: { color: colors.primaryText, fontSize: 15, lineHeight: 22 },
    recentMetaRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    recentMeta: { color: colors.muted, fontSize: 11 },
    recentEmpty: { color: colors.muted, fontSize: 14 },
    workflowActions: { gap: spacing.sm },
    resourcesShortcut: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    resourcesShortcutIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentBackground,
    },
    resourcesShortcutCopy: { flex: 1, gap: spacing.xxs },
    resourcesShortcutDescription: {
      color: colors.secondaryText,
      fontSize: 13,
      lineHeight: 18,
    },
    analysisShortcut: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: colors.accentBackground,
      borderWidth: 1,
      borderColor: colors.border,
    },
    analysisShortcutIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
    },
    analysisShortcutCopy: { flex: 1, gap: spacing.xxs },
    analysisShortcutDescription: {
      color: colors.secondaryText,
      fontSize: 13,
      lineHeight: 18,
    },
    adminSection: {
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      gap: spacing.md,
      ...getShadows(colors).card,
    },
  });
