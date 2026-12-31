const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const read = (name) => fs.readFileSync(require.resolve("../src/" + name), "utf8");

test("mobile deleteAccount sends current_password in the DELETE body", async () => {
  const calls = [];
  const source = read("api/client.js")
    .replace('import { API_BASE_URL } from "../config";', 'const API_BASE_URL = "";')
    .replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};').replaceAll("export ", "");
  const api = vm.runInNewContext(source + "\napi", {
    setTimeout,
    clearTimeout,
    AbortController,
    fetch: async (path, options) => {
      calls.push([path, options]);
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({ message: "Account deleted successfully" }),
      };
    },
  });

  await api.deleteAccount("token-123", "MyPassword1!");
  assert.equal(calls.length, 1);
  const [path, options] = calls[0];
  assert.equal(path, "/auth/me");
  assert.equal(options.method, "DELETE");
  assert.equal(options.headers.Authorization, "Bearer token-123");
  assert.deepEqual(JSON.parse(options.body), { current_password: "MyPassword1!" });
});

test("ConfirmDialog supports password confirmation and disables confirm until filled", () => {
  const dialog = read("components/ConfirmDialog.js");
  assert.match(dialog, /passwordLabel/);
  assert.match(dialog, /passwordValue/);
  assert.match(dialog, /<PasswordField/);
  assert.match(dialog, /autoComplete="current-password"/);
  assert.match(dialog, /const confirmDisabled = requiresPassword && \(!passwordValue \|\| loading\)/);
  assert.match(dialog, /disabled=\{confirmDisabled\}/);
});

test("SettingsScreen self-delete passes the typed password and keeps dialog open on failure", () => {
  const settings = read("screens/SettingsScreen.js");
  const auth = read("context/AuthContext.js");

  assert.match(settings, /await deleteAccount\(deletePassword\)/);
  assert.match(settings, /passwordLabel=\{t\.currentPassword\}/);
  assert.match(settings, /passwordValue=\{deletePassword\}/);
  assert.match(settings, /passwordError=\{deleteError\}/);
  assert.doesNotMatch(settings, /await deleteAccount\(\)/);
  assert.match(auth, /api\.deleteAccount\(token, currentPassword\)/);
});

test("AdminUserDetailScreen requires admin password for status=deleted removal", () => {
  const detail = read("screens/AdminUserDetailScreen.js");
  assert.match(detail, /nextStatus === "deleted"/);
  assert.match(detail, /if \(requiresPassword\) body\.current_password = removePassword/);
  assert.match(detail, /passwordLabel=\{removing \? t\.currentPassword : undefined\}/);
  assert.match(detail, /passwordValue=\{removePassword\}/);
  assert.match(detail, /passwordError=\{removing \? removeError : undefined\}/);

  const adminCopySource = read("utils/adminCopy.js");
  assert.equal((adminCopySource.match(/passwordPrompt:/g) || []).length, 3);
});

test("error mapper resolves wrong-password details to localized checkPassword", () => {
  const errors = read("utils/errors.js");
  assert.match(errors, /case "Current password is incorrect": return t\.checkPassword;/);
});
