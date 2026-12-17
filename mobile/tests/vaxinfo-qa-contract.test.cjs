const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

test("mobile vaccine information reads the authoritative VaxInfo endpoint", () => {
  const client = read("src/api/client.js");
  const screen = read("src/screens/OfficialVaccineInfoScreen.js");
  assert.match(client, /listVaxInfoKnowledge/);
  assert.match(client, /\/vaxinfo\/knowledge/);
  assert.match(screen, /api\.listVaxInfoKnowledge/);
});

test("mobile question flow renders the source-grounded XAI answer contract", () => {
  const composer = read("src/screens/QuestionComposerScreen.js");
  const detail = read("src/screens/QuestionDetailScreen.js");
  assert.match(composer, /api\.createQuestion/);
  assert.match(composer, /analysis\.explanation/);
  assert.match(composer, /sourceUrls/);
  assert.match(detail, /visibleAnalysis\.explanation/);
});
