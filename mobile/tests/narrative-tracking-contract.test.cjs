const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("narrative tracking uses the existing narrative surfaces and secure API contract", () => {
  const client = read("src/api/client.js");
  const navigator = read("src/navigation/RootNavigator.js");
  const trackScreen = read("src/screens/TrackNarrativeScreen.js");
  const composer = read("src/screens/NarrativeComposerScreen.js");
  const resources = read("src/screens/ResourcesScreen.js");
  const narrativeList = read("src/screens/NarrativeListScreen.js");
  const narrativeDetail = read("src/screens/NarrativeDetailScreen.js");
  const tabs = read("src/components/BottomTabBar.js");

  assert.match(client, /request\("\/narratives\/track", \{ method: "POST", body \}\)/);
  assert.match(client, /getNarrativeTracking: \(token, narrativeId\)/);
  assert.match(navigator, /name="TrackNarrative"\s+component=\{TrackNarrativeScreen\}/);
  assert.equal((navigator.match(/name="TrackNarrative"/g) || []).length, 1);
  assert.doesNotMatch(trackScreen, /setReference|copyReference|narrativeReference/);
  assert.doesNotMatch(composer, /copyReference|setStringAsync\(submittedNarrative.reference|>\{submittedNarrative.reference\}/);
  assert.match(trackScreen, /api\.trackNarrative\(\{\s*tracking_code: trackingCode\.trim\(\),?\s*\}\)/);
  assert.match(trackScreen, /tracking_code/);
  assert.match(trackScreen, /trackingTimeline/);
  assert.match(trackScreen, /trackingResponse/);
  assert.match(trackScreen, /trackingSources/);
  assert.match(composer, /Clipboard\.setStringAsync/);
  assert.doesNotMatch(resources, /trackNarrative/);
  assert.doesNotMatch(narrativeList, /TrackNarrative|trackNarrative/);
  assert.doesNotMatch(narrativeDetail, /TrackNarrative|trackNarrative/);
  assert.doesNotMatch(tabs, /TrackNarrative/);
});

test("guest receipt feedback never uses native animation runtimes", () => {
  const composer = read("src/screens/NarrativeComposerScreen.js");
  const feedback = read("src/components/RiveFeedback.js");

  assert.match(composer, /submittedNarrative\.tracking_code/);
  assert.match(composer, /<ReceiptBurst \/>/);
  assert.doesNotMatch(composer, /react-native-reanimated|receiptEntrance/);
  assert.doesNotMatch(feedback, /@rive-app\/react-native|useRiveFile|react-native-reanimated/);
  assert.match(feedback, /Animated\.timing/);
});
