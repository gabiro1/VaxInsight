const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("mobile analysis requests use the same authenticated API contract as the backend", () => {
  const client = read("src/api/client.js");
  const config = read("src/config.js");
  const prediction = read("src/screens/AnalysisPredictionScreen.js");
  const explanation = read("src/screens/AnalysisExplanationScreen.js");

  assert.match(client, /Authorization: `Bearer \$\{options\.token\}`/);
  assert.match(client, /REQUEST_TIMEOUT_MS = 60_000/);
  assert.match(config, /https:\/\/VaxInfo-api\.onrender\.com\/api\/v1/);
  assert.match(
    prediction,
    /api\.predictAnalysis\(token, \{ text: trimmed \}\)/,
  );
  assert.match(
    explanation,
    /api\.getLocalAnalysisExplanation\(token, \{ text, top_k: 5 \}\)/,
  );
});

test("mobile analysis surfaces expose recoverable validation and service states", () => {
  const screens = [
    read("src/screens/AnalysisInsightsScreen.js"),
    read("src/screens/AnalysisPredictionScreen.js"),
    read("src/screens/AnalysisExplanationScreen.js"),
    read("src/screens/AnalysisGlobalExplanationScreen.js"),
    read("src/screens/AnalysisAboutScreen.js"),
  ];

  for (const source of screens) {
    assert.match(source, /ErrorState|InlineNotice/);
    assert.match(source, /getErrorMessage/);
  }
  assert.match(
    read("src/screens/AnalysisPredictionScreen.js"),
    /analysisInputRequired/,
  );
  assert.match(
    read("src/screens/AnalysisPredictionScreen.js"),
    /analysisInputTooLong/,
  );
  assert.match(read("src/screens/AnalysisInsightsScreen.js"), /onRetry/);
});

test("mobile results render model scores and preserve the confidence boundary", () => {
  const results = read("src/screens/AnalysisResultsScreen.js");
  const explanation = read("src/screens/AnalysisExplanationScreen.js");
  const limitations = read("src/components/AnalysisComponents.js");

  assert.match(results, /model_score_probability/);
  assert.match(results, /analysisScoresDescription/);
  assert.match(explanation, /additivity_error/);
  assert.match(explanation, /shap_value/);
  assert.match(limitations, /SHAP/);
  assert.doesNotMatch(results, /t\.aiConfidence/);
});

test("analysis screens do not log or echo submitted text", () => {
  const screenPaths = [
    "src/screens/AnalysisPredictionScreen.js",
    "src/screens/AnalysisResultsScreen.js",
    "src/screens/AnalysisExplanationScreen.js",
    "src/screens/AnalysisGlobalExplanationScreen.js",
  ];

  for (const screenPath of screenPaths) {
    const source = read(screenPath);
    assert.doesNotMatch(source, /console\.(log|info|warn|error)/);
  }
  assert.match(
    read("src/screens/AnalysisExplanationScreen.js"),
    /analysisTextNotDisplayed/,
  );
});

test("analysis results can share a sanitized report without submitted text", () => {
  const results = read("src/screens/AnalysisResultsScreen.js");
  const report = read("src/utils/analysisReport.js");

  assert.match(results, /Share\.share/);
  assert.match(results, /buildAnalysisReport/);
  assert.match(results, /analysisShareReport/);
  assert.match(report, /textOmitted/);
  assert.doesNotMatch(report, /prediction\.text/);
  assert.doesNotMatch(report, /submittedText/);
});
