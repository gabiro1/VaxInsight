const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("CHW navigation exposes settings while profile remains a reachable screen", () => {
  const tabs = read("src/components/BottomTabBar.js");
  const navigator = read("src/navigation/RootNavigator.js");

  assert.match(tabs, /route: "Home"/);
  assert.match(tabs, /route: "NarrativeList"/);
  assert.match(tabs, /route: "Settings"/);
  assert.match(tabs, /route: "More"/);
  assert.match(tabs, /resourceActions/);
  assert.doesNotMatch(tabs, /route: "Account"/);
  assert.doesNotMatch(tabs, /user\?\.role/);
  assert.match(navigator, /name="Resources"/);
  assert.match(navigator, /name="Account"/);
  assert.match(navigator, /name="Settings"/);
  assert.match(navigator, /name="VaccineArticleDetail"/);
});

test("administrators get the administration dashboard in the primary navbar slot", () => {
  const tabs = read("src/components/BottomTabBar.js");
  const navigator = read("src/navigation/RootNavigator.js");
  const dashboard = read("src/screens/AdminDashboardScreen.js");
  const content = read("src/screens/AdminVaccineContentScreen.js");
  const importScreen = read("src/screens/AdminNarrativeImportScreen.js");
  const composer = read("src/screens/NarrativeComposerScreen.js");

  assert.match(tabs, /primaryRoute === "Admin"/);
  assert.match(tabs, /label: t\.adminDashboard/);
  assert.match(navigator, /user\?\.role === "administrator"\s+\? "Admin"/);
  assert.match(
    navigator,
    /name="Admin"\s+component=\{AuthenticatedAdminDashboardScreen\}/,
  );
  assert.match(dashboard, /navigation\.navigate\("AdminContent"\)/);
  assert.match(dashboard, /label=\{t\.adminManageContent\}/);
  assert.match(content, /api\.createVaccineContent/);
  assert.match(content, /status: form\.status/);
  assert.match(content, /adminAddContent/);
  assert.match(content, /formVisible \? \(/);
  assert.match(content, /setForm\(\{ \.\.\.initialForm \}\)/);
  assert.match(navigator, /name="AdminNarrativeImport"/);
  assert.match(dashboard, /navigate\("AdminNarrativeImport"\)/);
  assert.match(importScreen, /DocumentPicker\.getDocumentAsync/);
  assert.match(importScreen, /api\.importNarratives/);
  assert.match(composer, /navigate\("AdminNarrativeImport"\)/);
});

test("CHW home copy and data sections remain source-backed", () => {
  const translations = read("src/i18n/translations.js");
  const home = read("src/screens/HomeScreen.js");

  assert.match(translations, /chwHeroTitle: "Listen\. Understand\. Share\."/);
  assert.match(
    translations,
    /chwHeroCardDescription:\s*"Capture community vaccine-related concerns and connect them with reliable information\."/,
  );
  assert.match(home, /personalSummary\.activity\?\.submitted/);
  assert.match(home, /personalSummary\.activity\?\.under_review/);
  assert.match(home, /personalSummary\.activity\?\.reviewed/);
  assert.match(home, /api\.listVaccineContent/);
  assert.match(home, /api\.listArticles/);
  assert.match(home, /api\.listVaxInfoKnowledge/);
  assert.match(home, /knowledge: item/);
  assert.match(home, /VaccineArticleDetail/);
  assert.doesNotMatch(home, /navigation\.navigate\("Resources"\)/);
  assert.doesNotMatch(home, /\{mayAsk\(user\)/);
});

test("CHWs open the community narrative queue from the primary navigation", () => {
  const navigator = read("src/navigation/RootNavigator.js");
  const tabs = read("src/components/BottomTabBar.js");

  assert.match(navigator, /user\?\.role === "chw"\s+\? "PrivateFactChecks"/);
  assert.match(navigator, /AuthenticatedPrivateFactChecksScreen/);
  assert.match(tabs, /primaryRoute === "PrivateFactChecks"/);
  assert.match(tabs, /privateCopy\(language\)\.title/);
});

test("CHWs use official vaccine information instead of a separate learning-materials shortcut", () => {
  const tabs = read("src/components/BottomTabBar.js");

  assert.match(tabs, /role !== "reviewer" && role !== "chw"/);
  assert.match(tabs, /official-vaccine-info/);
  assert.match(tabs, /route: "VaccineInfo"/);
});

test("resources keep unavailable learning content honest and expose original sources", () => {
  const resources = read("src/screens/ResourcesScreen.js");
  const article = read("src/screens/VaccineArticleDetailScreen.js");
  const vaccineInfo = read("src/screens/OfficialVaccineInfoScreen.js");

  assert.match(resources, /<EmptyState/);
  assert.match(resources, /learningResourcesEmptyDescription/);
  assert.match(article, /Linking\.openURL/);
  assert.match(vaccineInfo, /item\.source\?\.url/);
});

test("public vaccine information remains available before authentication", () => {
  const client = read("src/api/client.js");
  const navigator = read("src/navigation/RootNavigator.js");
  const welcome = read("src/screens/WelcomeScreen.js");
  const resources = read("src/screens/ResourcesScreen.js");
  const vaccineInfo = read("src/screens/OfficialVaccineInfoScreen.js");
  const article = read("src/screens/VaccineArticleDetailScreen.js");
  const narratives = read("src/screens/ApprovedNarrativesScreen.js");

  assert.match(client, /listVaccineContent: \(params\)/);
  assert.match(client, /getVaccineContent: \(contentId\)/);
  assert.match(client, /listPublishedNarratives: \(params\)/);
  assert.doesNotMatch(welcome, /browseVaccineUpdates/);
  assert.doesNotMatch(navigator, /PublicResourcesScreen/);
  assert.match(resources, /browseVaccineUpdates/);
  assert.match(resources, /navigation\.navigate\("VaccineInfo"\)/);
  assert.match(
    navigator,
    /name="ApprovedNarratives"\s+component=\{ApprovedNarrativesScreen\}/,
  );
  assert.doesNotMatch(vaccineInfo, /authenticatedRequest/);
  assert.doesNotMatch(article, /authenticatedRequest/);
  assert.doesNotMatch(narratives, /authenticatedRequest/);
  assert.match(resources, /navigate\("QuestionComposer"\)/);
  assert.match(resources, /navigate\("NarrativeComposer"\)/);
});

test("account email changes enter the explicit verification state", () => {
  const auth = read("src/context/AuthContext.js");
  const navigator = read("src/navigation/RootNavigator.js");

  assert.match(auth, /persistPendingEmailVerification\(nextEmail\)/);
  assert.match(navigator, /pendingEmailVerification/);
  assert.match(navigator, /name="VerifyEmail"/);
});

test("personal details edit on a separate profile screen", () => {
  const account = read("src/screens/AccountScreen.js");
  const editDetails = read("src/screens/EditPersonalDetailsScreen.js");
  const navigator = read("src/navigation/RootNavigator.js");

  assert.match(account, /navigate\("EditPersonalDetails"\)/);
  assert.doesNotMatch(account, /<InputField/);
  assert.doesNotMatch(account, /changePassword/);
  assert.match(editDetails, /updateProfile/);
  assert.match(editDetails, /changePassword/);
  assert.match(editDetails, /<PasswordField/);
  assert.match(editDetails, /navigation\.goBack\(\)/);
  assert.match(navigator, /name="EditPersonalDetails"/);
});

test("profile settings icon opens a dedicated settings screen", () => {
  const account = read("src/screens/AccountScreen.js");
  const settings = read("src/screens/SettingsScreen.js");
  const navigator = read("src/navigation/RootNavigator.js");

  assert.match(account, /name="settings-outline"/);
  assert.match(account, /navigate\("Settings"\)/);
  assert.doesNotMatch(account, /<AppearanceSelector \/>|<FontSizeSelector \/>/);
  assert.match(settings, /settingsAccountSection/);
  assert.match(settings, /settingsPreferencesSection/);
  assert.match(settings, /icon="notifications-outline"/);
  assert.match(settings, /navigate\("NotificationSettings"\)/);
  assert.match(settings, /settingsSupportSection/);
  assert.match(settings, /navigate\("Account"\)/);
  assert.match(settings, /<SettingsPicker/);
  assert.match(settings, /privacyPolicy/);
  assert.match(settings, /deleteRow/);
  assert.doesNotMatch(account, /<DangerButton/);
  assert.match(navigator, /name="Settings"/);
});

test("settings structure uses the shared light, dark, and system theme tokens", () => {
  const settings = read("src/screens/SettingsScreen.js");

  assert.match(settings, /useTheme/);
  assert.match(settings, /backgroundColor: colors\.background/);
  assert.match(settings, /backgroundColor: colors\.surface/);
  assert.match(settings, /color: colors\.primaryText/);
  assert.doesNotMatch(settings, /#[0-9A-F]{3,8}/i);
});

test("help and support provides FAQs and a configurable contact path", () => {
  const settings = read("src/screens/SettingsScreen.js");
  const support = read("src/screens/HelpSupportScreen.js");
  const config = read("src/config.js");
  const navigator = read("src/navigation/RootNavigator.js");

  assert.match(settings, /navigate\("HelpSupport"\)/);
  assert.match(support, /Linking\.openURL/);
  assert.match(support, /mailto:/);
  assert.match(support, /commonQuestions/);
  assert.match(config, /EXPO_PUBLIC_SUPPORT_EMAIL/);
  assert.match(navigator, /name="HelpSupport"/);
});

test("mobile requests have a bounded timeout and theme follows the system by default", () => {
  const client = read("src/api/client.js");
  const config = read("src/config.js");
  const appConfig = read("app.json");

  assert.match(client, /REQUEST_TIMEOUT_MS = 60_000/);
  assert.match(client, /controller\.abort\(\)/);
  assert.doesNotMatch(config, /vaxinsight-api\.onrender\.com/);
  assert.match(appConfig, /"userInterfaceStyle": "automatic"/);
});

test("Android builds declare internet access for API requests", () => {
  const appConfig = read("app.json");

  assert.deepEqual(JSON.parse(appConfig).expo.android.permissions.sort(), [
    "INTERNET", "USE_BIOMETRIC", "USE_FINGERPRINT",
  ]);
});

test("home replaces logout with a functional notification entry point", () => {
  const home = read("src/screens/HomeScreen.js");
  const notifications = read("src/screens/NotificationInboxScreen.js");
  const notificationSettings = read("src/screens/NotificationsScreen.js");
  const auth = read("src/context/AuthContext.js");
  const notificationDevice = read("src/utils/notificationDevice.js");
  const settings = read("src/screens/SettingsScreen.js");
  const navigator = read("src/navigation/RootNavigator.js");
  const client = read("src/api/client.js");
  const app = read("App.js");
  const appConfig = read("app.json");

  assert.match(home, /accessibilityLabel={t\.notifications}/);
  assert.match(home, /name="notifications-outline"/);
  assert.match(home, /setNotificationVisible\(true\)/);
  assert.match(home, /<NotificationInboxScreen/);
  assert.match(home, /modal/);
  assert.doesNotMatch(home, /log-out-outline|confirmSignOut/);
  assert.match(notifications, /addNotificationReceivedListener/);
  assert.match(notifications, /emptyTitle/);
  assert.match(notifications, /<Modal/);
  assert.match(notifications, /visible=\{visible\}/);
  assert.match(notificationSettings, /registerNotificationDevice/);
  assert.match(notificationSettings, /requestPermissionsAsync/);
  assert.match(notificationSettings, /updateNotificationPreferences/);
  assert.match(notificationSettings, /notificationDeviceStorageKey/);
  assert.match(notificationSettings, /Constants\.appOwnership === "expo"/);
  assert.match(notificationSettings, /notificationsBuildRequired/);
  assert.match(notificationSettings, /status === 404/);
  assert.match(auth, /deleteNotificationDevice/);
  assert.match(auth, /clearRegisteredNotificationDevice/);
  assert.match(notificationDevice, /NOTIFICATION_DEVICE_STORAGE_PREFIX/);
  assert.match(settings, /navigate\("NotificationSettings"\)/);
  assert.match(client, /getNotificationPreferences/);
  assert.match(client, /registerNotificationDevice/);
  assert.match(navigator, /name="Notifications"/);
  assert.match(navigator, /name="NotificationSettings"/);
  assert.match(app, /setNotificationHandler/);
  assert.match(appConfig, /"expo-notifications"/);
});

test("welcome screen does not render the evidence card", () => {
  const welcome = read("src/screens/WelcomeScreen.js");
  const hero = read("src/components/CinematicHero.js");
  const translations = read("src/i18n/translations.js");

  assert.doesNotMatch(welcome, /heroCardHeading/);
  assert.match(welcome, /heroDescription/);
  assert.doesNotMatch(hero, /cardShell|cardHeading|cardDescription/);
  assert.doesNotMatch(translations, /Evidence, made human\./);
});

test("Health Expert accounts use the Health Expert display label", () => {
  const translations = read("src/i18n/translations.js");

  assert.match(translations, /reviewer: "Health Expert"/);
  assert.match(translations, /reviewer: "Inzobere mu buzima"/);
});
