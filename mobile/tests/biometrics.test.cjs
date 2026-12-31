const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function fixture() {
  const records = new Map();
  const sealed = new Map();
  const store = {
    canUseBiometricAuthentication: () => true,
    setItemAsync(name, value, options) {
      if (name.endsWith("Key")) assert.equal(options.requireAuthentication, true);
      records.set(name, value);
    },
    getItemAsync(name, options) {
      if (name.endsWith("Key")) assert.equal(options.requireAuthentication, true);
      return records.get(name);
    },
    deleteItemAsync: name => records.delete(name),
  };
  // Stub native handles, keeping payloads outside the simulated SecureStore.
  const crypto = {
    AESEncryptionKey: { generate: () => ({ encoded: () => "key" }), import: key => key },
    AESSealedData: { fromCombined: value => value },
    aesEncryptAsync(bytes) {
      sealed.set("ciphertext", bytes);
      return { combined: () => "ciphertext" };
    },
    aesDecryptAsync: value => sealed.get(value),
  };
  const source = fs.readFileSync(require.resolve("../src/utils/biometricVault.js"), "utf8")
    .replace(/^import .*$/gm, "").replace("export function", "function");
  const create = vm.runInNewContext(source + "\ncreateBiometricVault", {
    SecureStore: store, Platform: { OS: "android" }, TextEncoder, TextDecoder, require: () => crypto,
  });
  return { create, records, store };
}

const tokens = { access_token: "access", refresh_token: "refresh" };

test("biometric sign-in requires enrollment and never stores a password", async () => {
  const { create, store, records } = fixture();
  store.canUseBiometricAuthentication = () => false;
  assert.equal(await create().enable(tokens, "Enable"), false);
  assert.equal(records.size, 0);
});

test("rotation, restart, lock, cancellation and sign-out preserve the biometric boundary", async () => {
  const { create, store, records } = fixture();
  const first = create();
  assert.equal(await first.enable(tokens, "Enable"), true);
  assert.deepEqual([...records.values()], ["key", "ciphertext"]);
  await first.save({ ...tokens, refresh_token: "rotated" });
  first.lock();
  assert.equal(first.unlocked(), false);
  const next = create();
  assert.equal(await next.hasSession(), true);
  assert.equal(next.unlocked(), false);
  const get = store.getItemAsync;
  store.getItemAsync = () => { throw new Error("cancelled"); };
  await assert.rejects(next.open("Unlock"), /cancelled/);
  assert.equal(next.unlocked(), false);
  store.getItemAsync = get;
  assert.equal((await next.open("Unlock")).refresh_token, "rotated");
  await next.clear();
  assert.equal(next.unlocked(), false);
  assert.equal(await next.hasSession(), false);
  assert.equal(records.size, 0);
});

test("an invalidated key cannot reopen a saved session", async () => {
  const { create, records } = fixture();
  await create().enable(tokens, "Enable");
  records.delete("VaxInfo.biometricKey");
  const next = create();
  assert.equal(await next.open("Unlock"), null);
  assert.equal(next.unlocked(), false);
});

test("ordinary logout replaces the token pair with a protected one-use grant", async () => {
  const { create, records } = fixture();
  const vault = create();
  await vault.enable(tokens, "Enable");
  await vault.save({ grant: "return-once" });
  vault.lock();
  const reopened = create();
  assert.equal(await reopened.hasSession(), true);
  assert.equal(reopened.unlocked(), false);
  assert.deepEqual([...records.values()], ["key", "ciphertext"]);
  const saved = await reopened.open("Sign in");
  assert.equal(saved.grant, "return-once");
  assert.equal(saved.refresh_token, undefined);
  assert.equal(saved.access_token, undefined);
  await reopened.save(tokens);
  reopened.lock();
  assert.equal((await reopened.open("Unlock")).grant, undefined);
});

test("fingerprint probe scans a real touch first and only then reports unlinked or unrecognized", async () => {
  const { create, records, store } = fixture();
  const vault = create();
  const seenOptions = [];
  const originalSet = store.setItemAsync.bind(store);
  store.setItemAsync = (name, value, options) => {
    seenOptions.push(options);
    return originalSet(name, value, options);
  };

  // Enrolled phone finger touches the sensor, but no account is linked in this app.
  assert.equal(await vault.probe("Touch sensor"), "notLinked");
  assert.equal(seenOptions.length, 1);
  assert.equal(seenOptions[0].requireAuthentication, true);
  assert.equal(seenOptions[0].authenticationPrompt, "Touch sensor");
  assert.equal(records.has("VaxInfo.biometricProbeKey"), false);
  assert.equal(records.has("VaxInfo.biometricKey"), false);

  // Unrecognized finger (cancelled or locked out after failed touches) rejects after scanning.
  store.setItemAsync = () => { throw new Error("User canceled the authentication"); };
  assert.equal(await vault.probe("Touch sensor"), "notRecognized");
  assert.equal(records.has("VaxInfo.biometricProbeKey"), false);

  // Only skips the scan when device biometrics are unavailable entirely.
  store.canUseBiometricAuthentication = () => false;
  assert.equal(await vault.probe("Touch sensor"), "unavailable");
});

test("only authenticated settings can enroll, and login fingerprint button is always visible and requires prior setup", () => {
  const read = path => fs.readFileSync(require.resolve("../src/" + path), "utf8");
  const login = read("screens/LoginScreen.js");
  assert.doesNotMatch(login, /configureBiometrics|enroll|setupDialog/i);
  assert.doesNotMatch(login, /biometricEnabled && \(/);
  assert.match(login, /await unlockSession\(bio.unlock\)/);
  const primary = login.indexOf("label={t.signInAction}");
  assert.ok(primary > login.indexOf("<PasswordField"));
  assert.ok(login.indexOf("label={bio.unlock}") > primary);
  assert.match(login, /<SecondaryButton\s+label=\{bio\.unlock\}/);
  assert.match(login, /if \(biometricEnabled\) \{[\s\S]*?await unlockSession\(bio\.unlock\)[\s\S]*?return;\s*\}[\s\S]*?await probeBiometrics\(bio\.unlock\)/);
  assert.match(login, /setError\(bio\.notLinked\)/);
  assert.match(login, /setError\(bio\.notRecognized\)/);
  const setting = read("components/FingerprintSetting.js");
  assert.match(setting, /if \(!user \|\| Platform.OS !== "android"\) return null/);
  assert.match(setting, /configureBiometrics\(!biometricEnabled/);
  for (const screen of ["Account", "Settings"]) {
    assert.match(read("screens/" + screen + "Screen.js"), /<FingerprintSetting /);
  }
});
