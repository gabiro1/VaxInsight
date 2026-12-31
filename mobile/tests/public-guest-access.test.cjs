const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("welcome opens public Home and the guest shell exposes five destinations", () => {
  const welcome = read("src/screens/WelcomeScreen.js");
  const navigator = read("src/navigation/RootNavigator.js");
  const tabs = read("src/components/BottomTabBar.js");

  assert.match(welcome, /navigation\.replace\("Home"\)/);
  assert.match(navigator, /const PublicHomeScreen = withPublicShell\(HomeScreen\)/);
  assert.match(navigator, /name="Home"\s+component=\{PublicHomeScreen\}/);
  assert.match(navigator, /name="VaccineInfo"\s+component=\{PublicVaccineInfoScreen\}/);
  assert.match(navigator, /name="QuestionComposer"\s+component=\{PublicQuestionComposerScreen\}/);
  assert.match(navigator, /name="NarrativeComposer"\s+component=\{PublicNarrativeComposerScreen\}/);
  assert.match(navigator, /name="More"\s+component=\{PublicMoreScreen\}/);
  assert.match(tabs, /route: "VaccineInfo"/);
  assert.match(tabs, /route: "QuestionComposer"/);
  assert.match(tabs, /route: "NarrativeComposer"/);
  assert.match(tabs, /route: PUBLIC_PROFILE_ROUTE/);
  assert.match(tabs, /PUBLIC_MAIN_ROUTES/);
});

test("guest Home keeps the contribution actions public and minimal", () => {
  const home = read("src/screens/HomeScreen.js");
  const guestHome = home.slice(home.indexOf("function GuestHome"));
  const resources = read("src/screens/ResourcesScreen.js");
  const account = read("src/screens/AccountScreen.js");

  assert.match(home, /if \(!user\)/);
  assert.match(home, /api\.listVaccineContent/);
  assert.match(home, /api\.listArticles/);
  assert.match(home, /api\.listVaxInfoKnowledge/);
  assert.match(home, /knowledge: item/);
  assert.match(home, /<EmptyState/);
  assert.doesNotMatch(home, /<ProfileMenu/);
  assert.match(home, /onPress=\{\(\) => navigation\.navigate\("Account"\)\}/);
  assert.match(guestHome, /<GuestProfileMenu/);
  assert.match(guestHome, /navigate\("QuestionComposer",/);
  assert.match(home, /navigate\("NarrativeComposer"\)/);
  assert.match(home, /shareExperience/);
  assert.match(guestHome, /t\.trackNarrativeAction, "TrackNarrative"/);
  assert.doesNotMatch(home, /guestVaccineLink/);
  assert.doesNotMatch(home, /AuthRequiredModal|beginAuthentication/);
  assert.match(account, /label=\{t\.trackNarrative\}/);
  assert.match(account, /navigate\("TrackNarrative"\)/);
  assert.doesNotMatch(account, /navigate\("Resources"\)/);
  assert.doesNotMatch(guestHome, /navigate\("Resources"\)/);
  assert.match(resources, /navigate\("QuestionComposer"\)/);
  assert.match(resources, /navigate\("NarrativeComposer"\)/);
  assert.doesNotMatch(resources, /AuthRequiredModal|beginAuthentication/);
});

test("guest reads and submissions are public while personal reads remain protected", () => {
  const vaccineRoute = read("../backend/app/api/routes/vaccine_content.py");
  const narrativeRoute = read("../backend/app/api/routes/narratives.py");
  const questionRoute = read("../backend/app/api/routes/questions.py");

  assert.match(vaccineRoute, /def list_vaccine_content/);
  assert.match(vaccineRoute, /def get_vaccine_content/);
  assert.doesNotMatch(vaccineRoute.slice(0, vaccineRoute.indexOf("def list_vaccine_content")), /Depends\(.*get_current_user/);
  assert.match(narrativeRoute, /def list_published_narrative_communications/);
  assert.match(narrativeRoute, /@router\.post\(\s*"\/narratives"/);
  assert.match(narrativeRoute, /allow_guest_or_permission/);
  assert.match(questionRoute, /allow_guest_or_permission/);
  assert.match(questionRoute, /def get_public_question/);
  assert.match(questionRoute, /question_read_dependency = require_permissions/);
});

test("primary navigation labels the active pill and keeps every icon accessible", () => {
  const tabs = read("src/components/BottomTabBar.js");

  assert.match(tabs, /accessibilityLabel=\{item\.label\}/);
  assert.match(tabs, /<Ionicons/);
  assert.match(tabs, /selected && styles\.pill/);
  assert.match(tabs, /selected && selectedWidth >= 86/);
  assert.match(tabs, /borderRadius: 24/);
  assert.match(tabs, /<AppText[^>]*>\s*\{item\.label\}/);
});
