let draft;
let timer;

export function clearAnalysis() {
  clearTimeout(timer);
  draft = undefined;
}

export function saveDraft(token, text, result) {
  clearAnalysis();
  draft = { token, text, result };
  timer = setTimeout(clearAnalysis, 15 * 60 * 1000);
}

export function currentDraft(token) {
  return token && draft?.token === token ? draft : null;
}
