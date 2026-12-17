const fontSizePreferenceValues = ["small", "default", "large"];
const fontScaleByPreference = {
  small: 0.9,
  default: 1,
  large: 1.2,
};
const FONT_SIZE_STORAGE_KEY = "VaxInfo.fontSizePreference";

function isValidFontSizePreference(value) {
  return fontSizePreferenceValues.includes(value);
}

function resolveFontScale(preference) {
  return fontScaleByPreference[preference] || fontScaleByPreference.default;
}

async function loadFontSizePreference(storage) {
  const storedPreference = await storage.getItem(FONT_SIZE_STORAGE_KEY);
  return isValidFontSizePreference(storedPreference)
    ? storedPreference
    : "default";
}

async function saveFontSizePreference(storage, preference) {
  if (!isValidFontSizePreference(preference)) return;
  await storage.setItem(FONT_SIZE_STORAGE_KEY, preference);
}

module.exports = {
  FONT_SIZE_STORAGE_KEY,
  fontSizePreferenceValues,
  isValidFontSizePreference,
  resolveFontScale,
  loadFontSizePreference,
  saveFontSizePreference,
};
