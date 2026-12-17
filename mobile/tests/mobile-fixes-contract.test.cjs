const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("administrator content reads use the public content contract and remain admin-only for writes", () => {
  const content = read("src/screens/AdminVaccineContentScreen.js");
  const publicContent = read("src/screens/OfficialVaccineInfoScreen.js");

  assert.match(content, /api\.listVaccineContent\(\{ language: form\.language \}\)/);
  assert.doesNotMatch(content, /api\.listVaccineContent\(token/);
  assert.match(publicContent, /!isLearningMaterials && canManageContent/);
  assert.doesNotMatch(publicContent, /navigation\.navigate\("AuthChoice"\)/);
});

test("narrative language is selected independently from the interface language", () => {
  const composer = read("src/screens/NarrativeComposerScreen.js");

  assert.match(composer, /narrativeLanguage/);
  assert.match(composer, /language: narrativeLanguage/);
  assert.match(composer, /translations\.rw\.languageName/);
  assert.match(composer, /translations\.en\.languageName/);
  assert.match(composer, /t\.narrativeLanguage/);
});

test("reviewers do not receive owner narrative actions in mobile resources", () => {
  const resources = read("src/screens/ResourcesScreen.js");
  const permissions = read("../backend/app/core/permissions.py");

  assert.match(resources, /!isReviewer \? \(/);
  const reviewerBlock = permissions.slice(
    permissions.indexOf("UserRole.REVIEWER.value"),
    permissions.indexOf("UserRole.ADMINISTRATOR.value"),
  );
  assert.doesNotMatch(reviewerBlock, /NARRATIVE_CREATE/);
  assert.doesNotMatch(reviewerBlock, /NARRATIVE_READ_OWN/);
  assert.doesNotMatch(reviewerBlock, /NARRATIVE_UPDATE_OWN/);
  assert.match(reviewerBlock, /NARRATIVE_READ_ASSIGNED/);
  assert.match(reviewerBlock, /NARRATIVE_REVIEW/);
});

test("settings keeps the authenticated navigation shell and analysis explanation imports Pressable", () => {
  const navigator = read("src/navigation/RootNavigator.js");
  const explanation = read("src/screens/AnalysisExplanationScreen.js");

  assert.match(navigator, /const AuthenticatedSettingsScreen = withAuthenticatedShell\(SettingsScreen\)/);
  assert.match(navigator, /name="Settings" component=\{AuthenticatedSettingsScreen\}/);
  assert.match(explanation, /import \{ Pressable, ScrollView, StyleSheet, View \} from "react-native"/);
});

test("notification inbox storage is scoped to the authenticated account", () => {
  const inbox = read("src/screens/NotificationInboxScreen.js");

  assert.match(inbox, /INBOX_KEY_PREFIX/);
  assert.match(inbox, /user\?\.id/);
  assert.match(inbox, /const inboxKey = user\?\.id \? `\$\{INBOX_KEY_PREFIX\}\.\$\{user\.id\}`/);
  assert.match(inbox, /loadedKey === inboxKey/);
  assert.match(inbox, /Array\.isArray\(parsed\)/);
  assert.doesNotMatch(inbox, /AsyncStorage\.getItem\(INBOX_KEY\)/);
});

test("bootstrap failures have a retryable screen and pending guest destinations are role-safe", () => {
  const app = read("../mobile/App.js");
  const auth = read("src/context/AuthContext.js");
  const navigator = read("src/navigation/RootNavigator.js");

  assert.match(app, /fontError/);
  assert.match(app, /InitializationFailureScreen onRetry=\{onRetry\}/);
  assert.match(auth, /initializationError/);
  assert.match(auth, /retryInitialization/);
  assert.match(navigator, /canResumePendingDestination/);
  assert.match(navigator, /community_member.*chw.*administrator/);
  assert.match(navigator, /community_member.*chw.*reviewer/);
  assert.match(navigator, /name="HelpSupport" component=\{HelpSupportScreen\}/);
});

test("approved narratives expose topic filtering and backend pagination", () => {
  const feed = read("src/screens/ApprovedNarrativesScreen.js");

  assert.match(feed, /topic/);
  assert.match(feed, /page_size: 20/);
  assert.match(feed, /total_pages/);
  assert.match(feed, /requestedPage/);
  assert.match(feed, /label=\{t\.loadMore\}/);
  assert.match(feed, /label=\{t\.allTopics\}/);
});

test("verification, notification, invalid-route, and picker failures have recovery states", () => {
  const verification = read("src/screens/VerifyEmailScreen.js");
  const notifications = read("src/screens/NotificationsScreen.js");
  const routeState = read("src/components/InvalidRouteState.js");
  const adminImport = read("src/screens/AdminNarrativeImportScreen.js");
  const resources = read("src/screens/ResourcesScreen.js");
  const hero = read("src/components/CinematicHero.js");

  assert.match(verification, /requestError\?\.status === 403/);
  assert.match(verification, /inactiveAccount/);
  assert.match(notifications, /api\.deleteNotificationDevice/);
  assert.match(notifications, /NOTIFICATIONS_PERMISSION_DENIED/);
  assert.match(notifications, /ErrorState/);
  assert.match(routeState, /invalidRouteDescription/);
  assert.match(adminImport, /catch \(pickerError\)/);
  assert.match(resources, /onRetry=\{loadLearningMaterials\}/);
  assert.match(hero, /onError=\{\(\) => setImageError\(true\)\}/);
});

test("history screens support paginated recovery and all new gaps are tracked", () => {
  const narrativeHistory = read("src/screens/NarrativeHistoryScreen.js");
  const reviewHistory = read("src/screens/ReviewHistoryScreen.js");
  const tracker = fs.readFileSync(
    path.resolve(projectRoot, "../docs/mobile/missing_screen_tracker.md"),
    "utf8",
  );

  assert.match(narrativeHistory, /total_pages/);
  assert.match(narrativeHistory, /requestedPage/);
  assert.match(reviewHistory, /total_pages/);
  assert.match(reviewHistory, /requestedPage/);
  assert.match(tracker, /App initialization failure\/retry/);
  assert.match(tracker, /Persistent\/server-backed notification inbox/);
  assert.match(tracker, /Assignment management/);
});

test("backend-supported review and assignment screens are routed with their API contracts", () => {
  const navigator = read("src/navigation/RootNavigator.js");
  const client = read("src/api/client.js");
  const assignmentScreen = read("src/screens/AdminAssignmentManagementScreen.js");
  const dashboard = read("src/screens/AdminDashboardScreen.js");

  assert.match(navigator, /name="QuestionReviewQueue" component=\{QuestionReviewQueueScreen\}/);
  assert.match(navigator, /name="QuestionReviewDetail" component=\{QuestionReviewDetailScreen\}/);
  assert.match(navigator, /name="AdminAssignments" component=\{AdminAssignmentManagementScreen\}/);
  assert.match(client, /reassignAssignment/);
  assert.match(client, /revokeAssignment/);
  assert.match(assignmentScreen, /api\.listAssignments/);
  assert.match(assignmentScreen, /api\.listAdminUsers/);
  assert.match(assignmentScreen, /api\.reassignAssignment/);
  assert.match(assignmentScreen, /api\.revokeAssignment/);
  assert.match(dashboard, /navigate\("AdminAssignments"\)/);
});

test("guest questions render public AI output and rotate suggested questions", () => {
  const composer = read("src/screens/QuestionComposerScreen.js");

  assert.match(composer, /const analysis = detail\?\.latest_analysis/);
  assert.doesNotMatch(composer, /const analysis = user \? detail\?\.latest_analysis/);
  assert.match(composer, /suggestionOffset/);
  assert.match(
    composer,
    /getSuggestedQuestions\(\s*content,\s*language,\s*suggestionOffset\s*,?\s*\)/,
  );
  assert.match(composer, /setSuggestionOffset\(\(current\) => current \+ 3\)/);
});
