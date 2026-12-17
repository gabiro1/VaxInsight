import { formatScore } from "./analysisScore.js";

function formatLabel(label) {
  return String(label || "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function buildAnalysisReport({ prediction, predictions, labels = {} }) {
  const copy = {
    title: labels.analysisReportTitle || "VaxInfo analysis report",
    model: labels.analysisModelVersion || "Model version",
    task: labels.analysisTask || "Task",
    scores: labels.analysisModelScores || "Theme scores",
    predicted: labels.analysisReportPredicted || "predicted",
    notCalibrated:
      labels.analysisReportNotCalibrated ||
      "Scores are not calibrated confidence values.",
    responsibleUse: labels.analysisResponsibleTitle || "Responsible use",
    limitations: labels.analysisLimitations || "Limitations",
    textOmitted:
      labels.analysisReportTextOmitted ||
      "Submitted text is intentionally omitted from this report.",
  };
  const scoreLines = (predictions || []).map((item) => {
    const predictedLabel = item.predicted ? ` (${copy.predicted})` : "";
    return `- ${formatLabel(item.label)}: ${formatScore(item.model_score_probability)}${predictedLabel}`;
  });
  const limitationLines = (prediction?.limitations || []).map(
    (item) => `- ${item}`,
  );

  return [
    copy.title,
    `${copy.model}: ${prediction?.model_version || "-"}`,
    `${copy.task}: ${prediction?.task || "-"}`,
    "",
    copy.scores,
    ...scoreLines,
    "",
    copy.notCalibrated,
    "",
    copy.responsibleUse,
    prediction?.responsible_use || "-",
    "",
    copy.limitations,
    ...limitationLines,
    "",
    copy.textOmitted,
  ].join("\n");
}
