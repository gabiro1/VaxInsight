const assert = require("node:assert/strict");
const test = require("node:test");

const { sanitizeDisplayText } = require("../src/utils/text.js");

test("removes em dashes from displayed text while keeping the sentence readable", () => {
  assert.equal(
    sanitizeDisplayText("This week\u2014even rough notes\u2014and the final update."),
    "This week, even rough notes, and the final update.",
  );
});

test("leaves ordinary hyphens and en dashes unchanged", () => {
  assert.equal(sanitizeDisplayText("follow-up 1\u201310"), "follow-up 1\u201310");
});
