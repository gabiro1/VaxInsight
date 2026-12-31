const test = require("node:test");
const assert = require("node:assert/strict");
const {chatPreferenceKey, loadChoice, saveChoice} = require("../src/utils/chatConsent.cjs");

function storage() {
  const values = new Map();
  return {getItem: async key => values.get(key) ?? null,
    setItem: async (key, value) => values.set(key, value)};
}
const local = { externalAI: false };
const external = { externalAI: true };

test("Guest and account choices persist separately across reloads", async () => {
  const db = storage();
  const guest = chatPreferenceKey(null);
  const owner = chatPreferenceKey({id:"1"});
  assert.deepEqual(await loadChoice(db, guest), local);
  await saveChoice(db, guest, local);
  assert.deepEqual(await loadChoice(db, owner), local);
  await saveChoice(db, owner, external);
  assert.deepEqual(await loadChoice(db, chatPreferenceKey(null)), local);
  assert.deepEqual(await loadChoice(db, chatPreferenceKey({id:"1"})), external);
  assert.deepEqual(await loadChoice(db, chatPreferenceKey({id:"2"})), local);
});

test("Only explicit external AI opt-in is restored from legacy chat choices", async () => {
  const db = storage();
  const key = chatPreferenceKey(null);
  for (const consented of [true, false]) {
    for (const externalAI of [true, false]) {
      await db.setItem(key, JSON.stringify({consented, externalAI}));
      assert.deepEqual(await loadChoice(db, key), {externalAI: consented && externalAI});
    }
  }
  await saveChoice(db, key, external);
  await saveChoice(db, key, local);
  assert.deepEqual(await loadChoice(db, key), local);
});

test("Invalid data never grants consent and storage failures propagate", async () => {
  const db = storage();
  const key = chatPreferenceKey(null);
  for (const raw of ["bad", "null", '{"consented":"true","externalAI":true}']) {
    await db.setItem(key, raw);
    assert.deepEqual(await loadChoice(db, key), local);
  }
  db.setItem = async () => {throw Error("unavailable")};
  await assert.rejects(saveChoice(db, key, external), /unavailable/);
});
