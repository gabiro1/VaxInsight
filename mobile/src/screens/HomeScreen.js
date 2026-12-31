import { measureOrigin } from "../components/RouteMotion";
import { Reveal } from "../components/FeedbackMotion";
import { Skeleton } from "../components/Skeleton";
import { GuestProfileMenu } from "../components/GuestProfileMenu";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useMotionDisabled } from "../components/Motion";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  useWindowDimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SettingsGroup, SettingsRow } from "../components/SettingsGroup";

import { api } from "../api/client";
import { privateCopy } from "../utils/privateFactCheck";
import { useAuth } from "../context/AuthContext";
import { reviewLabels } from "./AnswerReview";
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
import { StatusPill } from "../components/StatusPill";
import { EmptyState, ErrorState } from "../components/StateView";
import { NotificationInboxScreen } from "./NotificationInboxScreen";

function updateTimestamp(item) {
  const value = item.published_at || item.approved_at || item.updated_at || item.reviewed_at || item.created_at;
  const time = value ? Date.parse(value) : 0;
  return Number.isFinite(time) ? time : 0;
}

function PlatformMetric({ colors, icon, label, value, suffix = "", styles }) {
  return (
    <View style={styles.platformMetric}>
      <Ionicons color={colors.icon} name={icon} size={19} />
      <AppText style={styles.rowTitle}>{label}</AppText>
      <AppText
        style={styles.platformMetricValue}
      >{value == null ? "—" : `${value}${suffix}`}</AppText>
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
  const personalSummary =
    user?.id && ownerSnapshot?.owner === user.id ? ownerSnapshot.summary : null;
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
  const [notificationVisible, setNotificationVisible] = useState(false);


  const canManageNarratives = [
    "community_member",
    "chw",
    "reviewer",
    "administrator",
  ].includes(user?.role);
  const isAdmin = user?.role === "administrator";
  const showOwnerActivity = ["community_member", "chw"].includes(user?.role);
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
        ? {
            activity: await authenticatedRequest((token) =>
              api.getOwnerQuestionCounts(token),
            ),
          }
        : await authenticatedRequest((token) =>
            api.getPersonalDashboardSummary(token),
          );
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

  useEffect(
    () => navigation.addListener("focus", loadPersonalSummary),
    [navigation, loadPersonalSummary],
  );

  const loadVaccineContent = useCallback(async (force = false) => {
    setVaccineLoading(true);
    setVaccineError("");
    const articleLanguage = ["en", "rw", "fr"].includes(language) ? language : "en";
    try {
      const [published, editions, knowledge] = await Promise.allSettled([
        api.listVaccineContent({}),
        api.listArticles(articleLanguage).then(items =>
          items.length || articleLanguage === "en" ? items : api.listArticles("en")),
        api.listVaxInfoKnowledge({}, force),
      ]);
      if (published.status === "rejected" && editions.status === "rejected" && knowledge.status === "rejected") {
        throw published.reason;
      }
      const entries = [
        ...(Array.isArray(published.value) ? published.value : []),
        ...(Array.isArray(editions.value) ? editions.value : []),
        ...(Array.isArray(knowledge.value) ? knowledge.value : []),
      ].sort((left, right) => updateTimestamp(right) - updateTimestamp(left));
      setVaccineContent(entries.slice(0, 1));
    } catch (requestError) {
      setVaccineError(getPublicContentErrorMessage(requestError, t));
    } finally {
      setVaccineLoading(false);
    }
  }, [language, t]);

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
        loadVaccineContent(true),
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

  // Independent requests can fail together when the connection drops.
  const notices = [
    ...new Set(
      [
        error,
        showOwnerActivity && personalSummaryError,
        isReviewer && reviewerError,
        isAdmin && adminSummaryError,
        canManageNarratives && !isReviewer && recentError,
      ].filter(Boolean),
    ),
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <BrandMark compact />
        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.profile}
            hitSlop={10}
            onPress={() => navigation.navigate("Account")}
            style={styles.headerIcon}
          >
            <Ionicons color={colors.ink} name="person-outline" size={21} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.notifications}
            hitSlop={10}
            onPress={() => setNotificationVisible(true)}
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
        <View style={styles.heroCopy}>
          <AppText accessibilityRole="header" variant="title">
            {isAdmin ? t.adminWelcomePrefix + " " : isChw ? t.chwWelcomePrefix + " " : ""}{displayName}
          </AppText>
          {isAdmin && <AppText style={styles.description}>{t.adminWelcomeDescription}</AppText>}
        </View>

        {notices.map(message => <InlineNotice key={message} message={message} />)}

        {isAdmin ? (
          <SettingsGroup>
            <SettingsRow icon="grid-outline" label={t.viewDashboard} onPress={() => navigation.navigate("Admin")} />
          </SettingsGroup>
        ) : isChw ? (
          <DashboardFeature
            colors={colors}
            styles={styles}
            title={t.chwHeroTitle}
            description={t.chwHeroDescription}
            action={t.newNarrative}
            icon="add"
            artwork={require("../../assets/chw-worker-hero.png")}
            onPress={() => navigation.navigate("NarrativeComposer")}
          />
        ) : isReviewer ? (
          <DashboardFeature
            colors={colors}
            styles={styles}
            title={t.aiReviewQueueTitle}
            description={(reviewLabels[language] || reviewLabels.en)[4]}
            action={t.viewAll}
            icon="clipboard-outline"
            artwork={require("../../assets/reviewer-health-expert.png")}
            onPress={() => navigation.navigate("QuestionReviewQueue")}
          />
        ) : user?.role === "community_member" ? (
          <SettingsGroup>
            <SettingsRow icon="chatbubble-outline" label={t.askQuestion}
              onPress={() => navigation.navigate("QuestionComposer")} />
            <SettingsRow icon="document-text-outline" label={t.newNarrative}
              onPress={() => navigation.navigate("NarrativeComposer")} />
          </SettingsGroup>
        ) : null}

        {showOwnerActivity ? (
          <View style={styles.personalActivitySection}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleCopy}>
                <AppText variant="section">{t.ownerActivityTitle}</AppText>
                <AppText style={styles.sectionDescription}>
                  {isReviewer
                    ? t.ownerQuestionsDescription
                    : t.ownerActivityDescription}
                </AppText>
              </View>
            </View>
            {personalSummaryLoading ? (
              <Skeleton variant="stats" label={t.loading} />
            ) : null}
            {personalSummary ? (
              <View style={styles.platformMetricGrid}>
                {!isReviewer && (
                  <>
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
                  </>
                )}
                {Number.isInteger(
                  personalSummary.activity?.approved_private_replies,
                ) && (
                  <PlatformMetric
                    colors={colors}
                    styles={styles}
                    icon="chatbubble-outline"
                    label={t.ownerApproved}
                    value={personalSummary.activity.approved_private_replies}
                  />
                )}
                {Number.isInteger(
                  personalSummary.activity?.resolved_private_narratives,
                ) && (
                  <PlatformMetric
                    colors={colors}
                    styles={styles}
                    icon="checkmark-circle-outline"
                    label={privateCopy(language).resolvedCount}
                    value={personalSummary.activity.resolved_private_narratives}
                  />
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
            </View>
            {reviewerLoading ? (
              <Skeleton variant="stats" label={t.loading} />
            ) : null}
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
                                  : "neutral"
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
              <Skeleton variant="stats" label={t.loading} />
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

        <VaccinePreview navigation={navigation} styles={styles} colors={colors} language={language} t={t}
          vaccineContent={vaccineContent} vaccineError={vaccineError} vaccineLoading={vaccineLoading}
          retry={loadVaccineContent} />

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
              </Pressable>
            </View>
            {recentLoading ? <Skeleton label={t.loading} /> : null}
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
      </ScrollView>
      <NotificationInboxScreen
        modal
        onClose={() => setNotificationVisible(false)}
        visible={notificationVisible}
      />
    </SafeAreaView>
  );
}

function VaccinePreview({ navigation, styles, colors, language, t, vaccineContent, vaccineError, vaccineLoading, retry }) {
  const article = useRef(null);
  const reduced = useMotionDisabled();
  const item = vaccineContent[0];
  const title = item?.title || item?.vaccine || "";
  const subtitle = item?.topic || item?.category || (item?.slug ? item.slug.toUpperCase() : "");
  const date = item?.published_at || item?.updated_at || item?.reviewed_at;
  const meta = [subtitle, date ? formatDate(date, language) : ""].filter(Boolean).join("  •  ");
  return (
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
          <Ionicons
            color={colors.mutedText}
            name="chevron-forward"
            size={16}
          />
        </Pressable>
      </View>
      {vaccineLoading ? (
        <Skeleton
          variant="update"
          count={1}
          label={t.vaccineUpdates + ", " + t.loading}
        />
      ) : null}
      {vaccineError && vaccineContent.length ? (
        <InlineNotice message={vaccineError} />
      ) : null}
      {vaccineError && !vaccineContent.length ? (
        <ErrorState
          actionLabel={t.retry}
          description={vaccineError}
          onRetry={() => retry(true)}
          title={
            vaccineError === t.serviceUnavailable
              ? t.serviceUnavailable
              : t.genericError
          }
        />
      ) : null}
      {!vaccineLoading && !vaccineError && !vaccineContent.length ? (
        <VaccineUpdatesEmpty t={t} />
      ) : null}
      {!vaccineLoading && vaccineContent.length ? (
        <Reveal>
          <Pressable
            accessibilityRole="button"
            ref={article}
            accessibilityLabel={title}
            onPress={() => measureOrigin(article, reduced, origin =>
              navigation.navigate("VaccineArticleDetail", item.slug
                ? { origin, slug: item.slug, previewTitle: title }
                : item.title
                  ? { origin, contentId: item.id, previewTitle: title }
                  : { origin, previewTitle: title, knowledge: item })
            )}
            style={({ pressed }) => [
              styles.updateCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.updateHeader}>
              <View style={styles.updateIcon}>
                <Ionicons
                  color={colors.secondaryText}
                  name="newspaper-outline"
                  size={21}
                />
              </View>
              <View style={styles.updateCopy}>
                <AppText variant="card">{title}</AppText>
                <AppText style={styles.updateMeta}>
                  {meta}
                </AppText>
              </View>
            </View>
            <AppText numberOfLines={4} style={styles.updateSummary}>
              {item.summary || item.detail}
            </AppText>
          </Pressable>
        </Reveal>
      ) : null}
    </View>
  );
}

function VaccineUpdatesEmpty({ t }) {
  return (
    <EmptyState
      compact
      icon="file-tray-outline"
      title={t.vaccineUpdatesEmptyTitle}
      description={t.vaccineUpdatesEmptyHint}
    />
  );
}

function DashboardFeature({ colors, styles, title, description, action, onPress, actionRef, artwork,
  icon = "chatbubble-ellipses-outline" }) {
  const { width, fontScale } = useWindowDimensions();
  const showArt = artwork && width >= 410 && fontScale <= 1.15;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title + ", " + action}
      accessibilityHint={description} onPress={onPress}
      style={({ pressed }) => [styles.askPanel, pressed && styles.pressed]}>
      <View style={styles.featureRow}>
        <View style={styles.featureCopy}>
          <AppText variant="section" style={{ color: colors.workspaceText }}>{title}</AppText>
          <AppText style={{ color: colors.workspaceSecondary }}>{description}</AppText>
        </View>
        {showArt && <Image accessible={false} source={artwork} resizeMode="contain" style={styles.featureImage} />}
      </View>
      <View ref={actionRef} collapsable={false} style={styles.askAction}>
        <Ionicons name={icon} size={20} color={colors.primaryButtonText} />
        <AppText style={styles.actionLabel}>{action}</AppText>
        <Ionicons name="arrow-forward" size={20} color={colors.primaryButtonText} />
      </View>
    </Pressable>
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
  const ask = useRef(null);
  const offset = useSharedValue(0);
  const reduced = useMotionDisabled();
  const onScroll = useAnimatedScrollHandler(event => {
    offset.value = Math.min(16, Math.max(0, event.contentOffset.y / 5));
  });
  const compact = useAnimatedStyle(() => ({
    paddingTop: reduced ? 20 : 20 - offset.value,
  }));
  return (
    <SafeAreaView style={styles.safeArea}>
      <Animated.View style={[styles.header, compact]}>
        <BrandMark compact />
        <GuestProfileMenu
          navigation={navigation}
          buttonStyle={styles.headerIcon}
        />
      </Animated.View>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16}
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
        <View style={styles.heroCopy}>
          <AppText accessibilityRole="header" variant="title">
            {language === "en" ? t.guestDashboardTitle : t.publicHomeTitle}
          </AppText>
          <AppText style={styles.description}>
            {t.publicHomeDescription}
          </AppText>
        </View>

        <DashboardFeature
          colors={colors}
          styles={styles}
          title={t.questionTitle}
          description={t.questionIntro}
          action={t.askQuestion}
          actionRef={ask}
          onPress={() => measureOrigin(ask, reduced, origin =>
            navigation.navigate("QuestionComposer", { origin })
          )}
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {[
            ["document-text-outline", t.shareExperience, "NarrativeComposer"],
            ["time-outline", t.trackNarrativeAction, "TrackNarrative"],
          ].map(([icon, label, destination]) => (
            <Pressable key={destination} accessibilityRole="button" accessibilityLabel={label}
              onPress={() => navigation.navigate(destination)}
              style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}>
              <View style={styles.actionIcon}>
                <Ionicons name={icon} size={22} color={colors.workspaceText} />
              </View>
              <AppText variant="card">{label}</AppText>
            </Pressable>
          ))}
        </View>

        <VaccinePreview navigation={navigation} styles={styles} colors={colors} language={language} t={t}
          vaccineContent={vaccineContent} vaccineError={vaccineError} vaccineLoading={vaccineLoading}
          retry={retry} />
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    scroll: {
      flexGrow: 1,
      paddingHorizontal: layout.gutter,
      paddingTop: spacing.lg - spacing.sm,
      paddingBottom: spacing.huge + 88,
      gap: spacing.lg,
    },
    quickAction: {
      flexGrow: 1, flexBasis: 128, minHeight: 116, justifyContent: "space-between", gap: spacing.sm,
      padding: spacing.md, backgroundColor: colors.surface, borderWidth: 1,
      borderColor: colors.border, borderRadius: radii.md,
    },
    actionIcon: {
      width: 40, height: 40, borderRadius: radii.sm, alignItems: "center",
      justifyContent: "center", backgroundColor: colors.workspaceSurface,
    },
    header: {
      paddingHorizontal: layout.gutter,
      paddingTop: layout.gutter,
      paddingBottom: spacing.sm,
      backgroundColor: colors.background,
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
    heroCopy: { marginTop: spacing.xs },
    description: { marginTop: spacing.sm, maxWidth: 350 },
    featureRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    featureCopy: { flex: 1, gap: spacing.xs },
    featureImage: { width: 112, height: 136 },
    actionLabel: {
      flexShrink: 1, color: colors.primaryButtonText,
      fontFamily: typography.family.bodySemibold, fontSize: typography.size.label,
    },
    askPanel: {
      padding: spacing.md, backgroundColor: colors.workspaceSurface,
      borderRadius: radii.md, gap: spacing.sm,
    },
    askAction: {
      flexDirection: "row", gap: spacing.sm,
      minHeight: layout.controlHeight, padding: spacing.sm, borderRadius: radii.sm,
      backgroundColor: colors.primaryAccent, alignItems: "center", justifyContent: "center",
    },
    platformSection: { gap: spacing.md },
    platformHeader: {
      flexWrap: "wrap",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    platformPeriod: { color: colors.secondaryText, fontSize: 14 },
    platformMetricGrid: {
      overflow: "hidden",
      borderRadius: radii.md,
      backgroundColor: colors.surface,
      ...getShadows(colors).card,
    },
    platformMetric: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      minHeight: 58,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    platformMetricValue: {
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 16,
    },
    rowTitle: {
      flexShrink: 1,
      flexGrow: 1,
      color: colors.primaryText,
      fontFamily: typography.family.bodySemibold,
      fontSize: 14,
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
      flexWrap: "wrap",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    viewAll: {
      minHeight: layout.touchTarget,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xxs,
    },
    viewAllLabel: {
      color: colors.secondaryText,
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
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },
    updateCopy: { flex: 1, gap: spacing.xxs },
    updateMeta: { color: colors.muted, fontSize: 12 },
    updateSummary: { color: colors.secondaryText, lineHeight: 22 },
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
      backgroundColor: colors.surfaceSecondary,
    },
    resourcesShortcutCopy: { flex: 1, gap: spacing.xxs },
    resourcesShortcutDescription: {
      color: colors.secondaryText,
      fontSize: 13,
      lineHeight: 18,
    },
  });
