const assert = require("node:assert/strict");
const test = require("node:test");
const { formatScore, isValidScore, comparePredictionScores } = require("../src/utils/analysisScore.js");
const { buildAnalysisReport } = require("../src/utils/analysisReport.js");

const invalid = [undefined, null, "", false, true, "0.5", NaN, Infinity, -Infinity, -0.01, 1.2];
const valid = [[0, "0.0%"], [0.5, "50.0%"], [1, "100.0%"]];

test("only numeric probabilities have a percentage and a drawable bar", () => {
  for (const [value, expected] of valid) {
    assert.equal(isValidScore(value), true);
    assert.equal(formatScore(value), expected);
  }
  for (const value of invalid) {
    assert.equal(isValidScore(value), false);
    assert.equal(formatScore(value), "-");
  }
});

test("predictions sort descending with stable ties and unavailable scores last", () => {
  const entries = [null, 0, 0.5, "1", 1, 0.5].map((value, id) => ({ id, model_score_probability: value }));
  assert.deepEqual(entries.sort(comparePredictionScores).map(entry => entry.id), [4, 2, 5, 1, 0, 3]);
});

test("shared report formats each score and keeps private text out", () => {
  for (const [value, expected] of [...valid, ...invalid.map(value => [value, "-"])]) {
    const report = buildAnalysisReport({
      prediction: { text: "private fixture" },
      predictions: [{ label: "example", model_score_probability: value }],
      labels: { analysisReportTitle: "Fixture title" },
    });
    assert.ok(report.split("\n").includes(`- Example: ${expected}`));
    assert.ok(report.startsWith("Fixture title"));
    assert.match(report, /not calibrated confidence/);
    assert.doesNotMatch(report, /private fixture/);
  }
});
