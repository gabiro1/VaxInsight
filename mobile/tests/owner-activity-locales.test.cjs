const test = require("node:test");
const assert = require("node:assert/strict");
const { translations } = require("../src/i18n/translations.js");
const { humanCopy, mayAsk } = require("../src/utils/humanQuestions.js");
const { privateCopy } = require("../src/utils/privateFactCheck.js");
const { guestSubmitError } = require("../src/utils/guestReceipt.cjs");
const { workflowError } = require("../src/utils/errors.js");

test("three locales compose distinct dashboard, staff, asker and error labels", () => {
  const locales = ["en","rw","fr"];
  for (const key of Object.keys(translations.en).filter(k => k.startsWith("owner") || k === "questionLanguageLabel")) {
    assert.equal(new Set(locales.map(l => translations[l][key])).size, 3, key);
  }
  for (const copy of [humanCopy, privateCopy]) {
    for (const locale of locales) assert.deepEqual(Object.keys(copy(locale)).sort(), Object.keys(copy("en")).sort());
    for (const key of Object.keys(copy("en"))) {
      assert.equal(new Set(locales.map(l => JSON.stringify(copy(l)[key]))).size, 3, key);
    }
  }
  for (const status of [401,422,429,503]) {
    assert.equal(new Set(locales.map(l => workflowError({status},translations[l]))).size,3);
    assert.equal(new Set(locales.map(l => guestSubmitError({status},l))).size,3);
  }
});
test("personal activity applies only to active asking roles", () => {
  for (const role of ["community_member","chw"]) assert.equal(mayAsk({role}),true);
  for (const user of [null,{role:"administrator"},{role:"reviewer"},{role:"chw",is_active:false}]) assert.equal(mayAsk(user),false);
});

test("affected screen keys resolve in each assembled catalog", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  for (const screen of ["HomeScreen","HumanQuestionScreens","PrivateFactChecksScreen","QuestionDetailScreen",
    "NarrativeComposerScreen","TrackNarrativeScreen","ReviewQueueScreen","PasswordResetScreen",
    "PasswordResetConfirmScreen","VerifyEmailScreen"]) {
    const source = fs.readFileSync(path.join(__dirname,"../src/screens",screen + ".js"),"utf8");
    for (const [, key] of source.matchAll(/\bt\.([A-Za-z]+)\b/g)) {
      for (const locale of ["en","rw","fr"]) assert.ok(translations[locale][key], screen + "/" + locale + "/" + key);
    }
  }
});
