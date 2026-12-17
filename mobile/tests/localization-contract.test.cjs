const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

function loadTranslations() {
  const source = read("src/i18n/translations.js").replace(
    /export const /g,
    "const ",
  );
  const context = {};
  vm.runInNewContext(
    `${source}\nresult = { translations, supportedLanguages, languageOptions };`,
    context,
  );
  return context.result;
}

function placeholders(value) {
  return Array.from(value.match(/\{[^}]+\}/g) || []).sort();
}

test("all supported languages have the complete translation key contract", () => {
  const { translations, supportedLanguages, languageOptions } =
    loadTranslations();
  const englishKeys = Object.keys(translations.en).sort();
  const establishedTranslationKeys = englishKeys.filter(
    (key) => !key.startsWith("analysis"),
  );

  assert.deepEqual(Array.from(supportedLanguages), [
    "en",
    "rw",
    "fr",
    "ar",
    "am",
    "id",
    "sw",
    "lg",
  ]);
  assert.deepEqual(
    Array.from(languageOptions, (option) => option.code),
    Array.from(supportedLanguages),
  );
  assert.ok(
    languageOptions.every((option) => option.flag),
    "each language needs a flag",
  );
  assert.deepEqual(
    Object.keys(translations).sort(),
    Array.from(supportedLanguages).sort(),
  );

  for (const language of ["fr", "ar", "am", "id", "sw", "lg"]) {
    const translatedKeys = establishedTranslationKeys.filter(
      (key) => translations[language][key] !== translations.en[key],
    );
    assert.ok(
      translatedKeys.length > establishedTranslationKeys.length * 0.9,
      `${language} is mostly English fallback`,
    );
  }

  for (const language of supportedLanguages) {
    assert.deepEqual(
      Object.keys(translations[language]).sort(),
      englishKeys,
      language,
    );
    for (const key of englishKeys) {
      assert.equal(
        typeof translations[language][key],
        "string",
        `${language}.${key}`,
      );
      assert.deepEqual(
        placeholders(translations[language][key]),
        placeholders(translations.en[key]),
        `${language}.${key} placeholders`,
      );
    }
  }
});

test("new translations retain product and source terminology", () => {
  const { translations } = loadTranslations();

  for (const language of ["fr", "ar", "am", "id", "sw", "lg"]) {
    assert.match(translations[language].chooseDescription, /VaxInfo/);
    assert.match(translations[language].contentSourceUrl, /URL/);
  }
});

test("language selector exposes every supported language and keeps persisted switching", () => {
  const selector = read("src/components/LanguageSelector.js");
  const context = read("src/context/LanguageContext.js");

  assert.match(selector, /languageOptions\.map/);
  assert.match(selector, /translations\[option\.code\]\.languageName/);
  assert.match(selector, /setLanguage\(option\.code\)/);
  assert.match(selector, /styles\.dropdown/);
  assert.match(selector, /option\.flag/);
  assert.match(context, /AsyncStorage\.setItem\(LANGUAGE_KEY, nextLanguage\)/);
});

test("settings exposes the persisted text-size preference and shared text applies it", () => {
  const account = read("src/screens/AccountScreen.js");
  const settings = read("src/screens/SettingsScreen.js");
  const appText = read("src/components/AppText.js");
  const inputField = read("src/components/InputField.js");

  assert.match(account, /navigate\("Settings"\)/);
  assert.match(settings, /useFontSize/);
  assert.match(settings, /textSizeOptions/);
  assert.match(settings, /setTextSizePreference/);
  assert.match(settings, /SettingsPicker/);
  assert.match(appText, /scaleTextStyle/);
  assert.match(inputField, /fontScale/);
});

test("Arabic direction is scoped to shared text and inputs without a global RTL flip", () => {
  const appText = read("src/components/AppText.js");
  const inputField = read("src/components/InputField.js");
  const languageContext = read("src/context/LanguageContext.js");

  assert.match(appText, /language === "ar"/);
  assert.match(appText, /writingDirection: "rtl"/);
  assert.match(inputField, /language === "ar"/);
  assert.match(inputField, /writingDirection: "rtl"/);
  assert.doesNotMatch(languageContext, /I18nManager|forceRTL|allowRTL/);
});

test("date formatting uses the selected language locale", () => {
  const errors = read("src/utils/errors.js");

  assert.match(errors, /fr: "fr-FR"/);
  assert.match(errors, /ar: "ar"/);
  assert.match(errors, /am: "am-ET"/);
  assert.match(errors, /id: "id-ID"/);
  assert.match(errors, /sw: "sw-KE"/);
  assert.match(errors, /lg: "lg-UG"/);
});
