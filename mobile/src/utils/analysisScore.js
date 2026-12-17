export function isValidScore(value) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

export function formatScore(value) {
  return isValidScore(value) ? `${(value * 100).toFixed(1)}%` : "-";
}

export function comparePredictionScores(left, right) {
  const a = left.model_score_probability;
  const b = right.model_score_probability;
  if (!isValidScore(a)) return isValidScore(b) ? 1 : 0;
  if (!isValidScore(b)) return -1;
  return b - a;
}
