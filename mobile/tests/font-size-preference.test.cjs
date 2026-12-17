const assert = require("node:assert/strict");
const test = require("node:test");

const {
  FONT_SIZE_STORAGE_KEY,
  fontSizePreferenceValues,
  isValidFontSizePreference,
  loadFontSizePreference,
  resolveFontScale,
  saveFontSizePreference,
} = require("../src/theme/fontSizePreference.js");

test("supports small, default, and large text preferences", () => {
  assert.deepEqual(fontSizePreferenceValues, ["small", "default", "large"]);
  assert.equal(isValidFontSizePreference("small"), true);
  assert.equal(isValidFontSizePreference("default"), true);
  assert.equal(isValidFontSizePreference("large"), true);
  assert.equal(isValidFontSizePreference("huge"), false);
  assert.equal(resolveFontScale("small"), 0.9);
  assert.equal(resolveFontScale("default"), 1);
  assert.equal(resolveFontScale("large"), 1.2);
  assert.equal(resolveFontScale("invalid"), 1);
});

test("font-size preference persists through the storage adapter", async () => {
  const values = new Map();
  const storage = {
    getItem: async (key) => values.get(key) || null,
    setItem: async (key, value) => values.set(key, value),
  };

  assert.equal(await loadFontSizePreference(storage), "default");
  await saveFontSizePreference(storage, "large");
  assert.equal(values.get(FONT_SIZE_STORAGE_KEY), "large");
  assert.equal(await loadFontSizePreference(storage), "large");
  await saveFontSizePreference(storage, "invalid");
  assert.equal(await loadFontSizePreference(storage), "large");
});
