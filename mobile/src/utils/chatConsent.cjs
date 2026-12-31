function chatPreferenceKey(user) {
  return "vaxinfo.chat-consent.v1:" + (user ? "user:" + user.id : "guest");
}

async function loadChoice(storage, key) {
  const raw = await storage.getItem(key);
  try {
    const value = JSON.parse(raw);
    // Older versions required both chat consent and explicit external opt-in.
    const valid = value?.version === 2 ||
      (value?.version === undefined && value?.consented === true);
    return { externalAI: valid && value?.externalAI === true };
  } catch {
    return { externalAI: false };
  }
}

async function saveChoice(storage, key, value) {
  const choice = { externalAI: value.externalAI === true };
  await storage.setItem(key, JSON.stringify({ version: 2, ...choice }));
  return choice;
}

module.exports = { chatPreferenceKey, loadChoice, saveChoice };
