const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("analysis client exposes the Phase 5 summary, prediction, and explanation contracts", () => {
  const client = read("src/api/client.js");

  assert.match(client, /getAnalysisDatasetSummary: \(token\)/);
  assert.match(client, /getAnalysisModel: \(token\)/);
  assert.match(client, /getGlobalAnalysisExplanation: \(token, params\)/);
  assert.match(client, /predictAnalysis: \(token, body\)/);
  assert.match(client, /getLocalAnalysisExplanation: \(token, body\)/);
  assert.match(client, /\/analysis\/dataset-summary/);
  assert.match(client, /\/analysis\/explanations\/global/);
  assert.match(client, /\/analysis\/predict/);
  assert.match(client, /\/analysis\/explanations\/local/);
});

test("analysis screens are reachable and use authenticated requests", () => {
  const navigator = read("src/navigation/RootNavigator.js");
  const insights = read("src/screens/AnalysisInsightsScreen.js");
  const prediction = read("src/screens/AnalysisPredictionScreen.js");
  const results = read("src/screens/AnalysisResultsScreen.js");
  const explanation = read("src/screens/AnalysisExplanationScreen.js");
  const global = read("src/screens/AnalysisGlobalExplanationScreen.js");
  const about = read("src/screens/AnalysisAboutScreen.js");

  for (const route of [
    "AnalysisInsights",
    "AnalysisPrediction",
    "AnalysisResults",
    "AnalysisExplanation",
    "AnalysisGlobalExplanation",
    "AnalysisAbout",
  ]) {
    assert.match(navigator, new RegExp(`name="${route}"`));
  }

  for (const source of [insights, prediction, explanation, global, about]) {
    assert.match(source, /authenticatedRequest/);
  }
  assert.match(results, /AnalysisExplanation/);
  assert.match(results, /AnalysisGlobalExplanation/);
});

test("analysis access is restricted to CHW and Health Expert roles", () => {
  const insights = read("src/screens/AnalysisInsightsScreen.js");
  const prediction = read("src/screens/AnalysisPredictionScreen.js");
  const explanation = read("src/screens/AnalysisExplanationScreen.js");
  const results = read("src/screens/AnalysisResultsScreen.js");
  const resources = read("src/screens/ResourcesScreen.js");
  const home = read("src/screens/HomeScreen.js");

  for (const source of [insights, prediction, explanation, results]) {
    assert.match(source, /new Set\(\["chw", "reviewer"\]\)/);
    assert.match(source, /analysisNoAccessDescription/);
  }
  assert.match(resources, /canUseAnalysis/);
  assert.match(resources, /navigate\("AnalysisInsights"\)/);
  assert.match(home, /isChw \|\| isReviewer/);
  assert.match(home, /navigate\("AnalysisInsights"\)/);
});

test("analysis screens preserve safe input and responsible-use boundaries", () => {
  const prediction = read("src/screens/AnalysisPredictionScreen.js");
  const results = read("src/screens/AnalysisResultsScreen.js");
  const explanation = read("src/screens/AnalysisExplanationScreen.js");
  const about = read("src/screens/AnalysisAboutScreen.js");

  assert.match(prediction, /MAX_TEXT_LENGTH = 5000/);
  assert.match(prediction, /analysisTextHelper/);
  assert.match(prediction, /analysisResponsibleDescription/);
  assert.match(results, /LimitationsCard/);
  assert.match(results, /analysisScoresDescription/);
  assert.match(explanation, /analysisTextNotDisplayed/);
  assert.match(about, /analysisHumanReviewRule/);
});

test("analysis localization covers English and Kinyarwanda workspace copy", () => {
  const translations = read("src/i18n/translations.js");

  assert.match(translations, /analysisWorkspace:/);
  assert.match(translations, /analysisInsights:/);
  assert.match(translations, /analysisPredictionResults:/);
  assert.match(translations, /analysisWhyResult:/);
  assert.match(translations, /analysisHumanReviewRule:/);
  assert.match(translations, /analysisCopy\[language\] \|\| analysisCopy\.en/);
});
