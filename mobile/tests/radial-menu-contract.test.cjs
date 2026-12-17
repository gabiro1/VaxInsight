const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("guest More opens the reusable radial menu with all required destinations", () => {
  const tabs = read("src/components/BottomTabBar.js");
  const menu = read("src/components/RadialMoreMenu.js");
  const packageJson = read("package.json");

  assert.match(packageJson, /"lucide-react-native"/);
  assert.match(tabs, /RadialMoreMenu/);
  assert.match(tabs, /isMore: true/);
  assert.match(tabs, /expanded: item\.isMore \? radialOpen/);
  assert.match(menu, /Animated\.stagger/);
  assert.match(menu, /onHoverIn/);
  assert.match(menu, /onRequestClose/);
  for (const icon of ["LogIn", "UserPlus", "SearchCheck", "Headset"]) {
    assert.match(menu, new RegExp(`\\b${icon}\\b`));
  }
  for (const route of ["Login", "Register", "TrackNarrative", "HelpSupport"]) {
    assert.match(menu, new RegExp(`route: "${route}"`));
  }
});

test("radial More actions expose outside dismissal and immediate navigation", () => {
  const menu = read("src/components/RadialMoreMenu.js");
  const tabs = read("src/components/BottomTabBar.js");

  assert.match(menu, /accessibilityRole="button"/);
  assert.match(menu, /onPress=\{onRequestClose\}/);
  assert.match(menu, /onActionRef\.current\(action\)/);
  assert.match(tabs, /navigation\.navigate\(action\.route\)/);
});
