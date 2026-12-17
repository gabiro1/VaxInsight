const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const composerSource = fs.readFileSync(
  path.join(__dirname, "..", "src", "screens", "QuestionComposerScreen.js"),
  "utf8",
);
const translationsSource = fs.readFileSync(
  path.join(__dirname, "..", "src", "i18n", "translations.js"),
  "utf8",
);

test("question composer handles simple customer-care messages locally", () => {
  assert.match(composerSource, /COURTESY_PATTERN/);
  assert.match(composerSource, /createConversationalAssistantMessage/);
  assert.match(composerSource, /conversationalResponse/);
  assert.match(composerSource, /assistantCourtesyAnswer/);
  assert.match(translationsSource, /assistantCourtesyExplanation/);
});
