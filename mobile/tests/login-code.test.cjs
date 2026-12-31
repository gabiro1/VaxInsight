const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const read = (name) => fs.readFileSync(require.resolve("../src/" + name), "utf8");

const t = {
  rateLimited: "RATE_LIMITED",
  networkError: "NETWORK_ERROR",
  serviceUnavailable: "UNAVAILABLE",
  invalidRequest: "INVALID_REQUEST",
  genericError: "GENERIC",
  sessionExpiredDescription: "SESSION_EXPIRED",
  notAuthorized: "NOT_AUTHORIZED",
  notFound: "NOT_FOUND",
  conflict: "CONFLICT",
  invalidEmail: "INVALID_EMAIL",
  verificationCodeInvalid: "CODE_INVALID",
  invalidCredentials: "BAD_CREDENTIALS",
  checkPassword: "CHECK_PASSWORD",
};

function loadHelpers() {
  const errorsSource = read("utils/errors.js").replace(/^export /gm, "");
  const { getErrorMessage } = vm.runInNewContext(errorsSource + "\n({ getErrorMessage })", {});
  const loginCodeSource = read("utils/loginCode.js")
    .replace(/^import .*$/gm, "")
    .replace(/^export /gm, "");
  const helpers = vm.runInNewContext(
    loginCodeSource +
      "\n({ getLoginCodeErrorMessage, normalizeCodeInput, REMEMBERED_EMAIL_KEY, LOGIN_CODE_RESEND_SECONDS })",
    { getErrorMessage },
  );
  const copySource = read("i18n/loginCode.js").replace(/^export /gm, "");
  const { loginCodeCopy } = vm.runInNewContext(copySource + "\n({ loginCodeCopy })", {});
  return { ...helpers, getErrorMessage, loginCodeCopy };
}

test("login code copy is available in English and Kinyarwanda with fallback", () => {
  const { loginCodeCopy } = loadHelpers();
  const en = loginCodeCopy("en");
  const rw = loginCodeCopy("rw");
  const frFallback = loginCodeCopy("fr");
  for (const key of [
    "useCode",
    "usePassword",
    "sendCode",
    "signInWithCode",
    "codeLabel",
    "codeHint",
    "codeSentNotice",
    "rememberEmail",
    "invalidCode",
    "tooManyAttempts",
  ]) {
    assert.ok(typeof en[key] === "string" && en[key].length > 0, key);
    assert.ok(typeof rw[key] === "string" && rw[key].length > 0, key);
    assert.notEqual(rw[key], en[key], key + " should be translated");
  }
  assert.equal(frFallback.sendCode, en.sendCode);
  assert.match(en.resendIn(30), /30/);
});

test("login code errors map to app-owned localized copy and never leak server strings", () => {
  const { getLoginCodeErrorMessage, loginCodeCopy } = loadHelpers();
  const lc = loginCodeCopy("en");

  assert.equal(
    getLoginCodeErrorMessage(
      { status: 400, detail: "The sign-in code is invalid or has expired" },
      t,
      lc,
    ),
    lc.invalidCode,
  );
  assert.equal(
    getLoginCodeErrorMessage(
      { status: 400, detail: "Too many incorrect codes. Please request a new sign-in code" },
      t,
      lc,
    ),
    lc.tooManyAttempts,
  );
  assert.equal(getLoginCodeErrorMessage({ status: 429, detail: "raw" }, t, lc), t.rateLimited);
  assert.equal(getLoginCodeErrorMessage({ status: 0, detail: "raw" }, t, lc), t.networkError);
  assert.equal(getLoginCodeErrorMessage({ status: 500, detail: "raw" }, t, lc), t.serviceUnavailable);
  assert.equal(
    getLoginCodeErrorMessage({ status: 400, detail: "lonshutijohn@gmail.com internal" }, t, lc),
    t.invalidRequest,
  );
});

test("normalizeCodeInput strips non-digits and caps at six characters", () => {
  const { normalizeCodeInput } = loadHelpers();
  assert.equal(normalizeCodeInput(" 12-34 56abc789 "), "123456");
  assert.equal(normalizeCodeInput(""), "");
  assert.equal(normalizeCodeInput(null), "");
});

test("login code endpoints use the expected public POST routes and payloads", async () => {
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
        json: async () => ({ message: "ok" }),
      };
    },
  });

  await api.requestLoginCode("person@example.com");
  await api.loginWithCode(
    { email: "person@example.com", code: "123456" },
    { "X-VaxInfo-Platform": "android" },
  );

  assert.deepEqual(
    calls.map(([path, opts]) => [path, opts.method, opts.headers.Authorization]),
    [
      ["/auth/login-code/request", "POST", undefined],
      ["/auth/login-code/verify", "POST", undefined],
    ],
  );
  assert.deepEqual(JSON.parse(calls[0][1].body), { email: "person@example.com" });
  assert.deepEqual(JSON.parse(calls[1][1].body), {
    email: "person@example.com",
    code: "123456",
  });
  assert.equal(calls[1][1].headers["X-VaxInfo-Platform"], "android");
});

test("AuthContext and LoginScreen wire code sign-in and remembered email cleanly", () => {
  const context = read("context/AuthContext.js");
  assert.match(context, /const signInWithCode = useCallback/);
  assert.match(context, /api\.loginWithCode\(/);
  assert.match(context, /signInWithCode,\r?\n\s+register,/);
  assert.match(context, /\r?\n\s+signIn,\r?\n\s+signInWithCode,\r?\n\s+revokeSession,/);

  const login = read("screens/LoginScreen.js");
  assert.match(login, /REMEMBERED_EMAIL_KEY/);
  assert.match(login, /AsyncStorage\.getItem\(REMEMBERED_EMAIL_KEY\)/);
  assert.match(login, /AsyncStorage\.setItem\(REMEMBERED_EMAIL_KEY/);
  assert.match(login, /accessibilityRole="checkbox"/);
  assert.match(login, /accessibilityState=\{\{ checked: rememberEmail \}\}/);
  assert.match(login, /api\.requestLoginCode\(normalizedEmail\)/);
  assert.match(login, /await signInWithCode\(\{ email: email\.trim\(\), code: normalizedCode \}\)/);
  assert.match(login, /autoComplete="one-time-code"/);
  assert.match(login, /keyboardType="number-pad"/);
  assert.match(login, /textContentType="oneTimeCode"/);
  assert.match(login, /LOGIN_CODE_RESEND_SECONDS/);
  assert.doesNotMatch(login, /translations\.js/);
});
