const assert = require("node:assert/strict");
const test = require("node:test");
const { translations } = require("../src/i18n/translations.js");
const { getErrorMessage, getPublicContentErrorMessage, formatErrorForLog } = require("../src/utils/errors.js");

test("all languages give readable messages without server or device details", () => {
  for (const t of Object.values(translations)) {
    for (const [status, key] of [[0,"networkError"], [400,"invalidRequest"], [401,"sessionExpiredDescription"],
      [403,"notAuthorized"], [404,"notFound"], [408,"requestTimeout"], [409,"conflict"], [422,"invalidRequest"],
      [429,"rateLimited"], [500,"serviceUnavailable"], [503,"serviceUnavailable"], [504,"requestTimeout"]]) {
      const message = getErrorMessage({ status, message:"SQL exception at http://192.168.1.2:8000", code:"JAVA_EXCEPTION" }, t);
      assert.ok(message);
      assert.equal(message, t[key]);
      assert.doesNotMatch(message, /HTTP|SQL|exception|JAVA|192\.168|Explanation:/i);
    }
  }
});

test("login errors are distinct from expired sessions", () => {
  const t = translations.en;
  assert.equal(getErrorMessage({ status:401 }, t, "login"), t.invalidCredentials);
  assert.equal(getErrorMessage({ status:401 }, t), t.sessionExpiredDescription);
  assert.equal(getErrorMessage({ status:409, detail:"An account with this email already exists" }, t), t.emailAlreadyRegistered);
  assert.equal(getErrorMessage({ status:400, detail:"The email verification code is invalid or expired" }, t), t.emailVerificationFailed);
});

test("validation and unexpected failures never echo submitted values", () => {
  const t = translations.en;
  const detail = [{loc:["body","email"], msg:"invalid", input:"private@example.org"}];
  assert.equal(getErrorMessage({ status:422, detail }, t), t.invalidEmail);
  assert.equal(getErrorMessage({ status:422, detail:[{loc:["body","password"],input:"private"}] },t),t.invalidRequest);
  assert.equal(getErrorMessage(new Error("Internal error with private data"),t),t.genericError);
  assert.equal(getErrorMessage(new TypeError("Network request failed"),t),t.networkError);
  assert.equal(getErrorMessage({name:"AbortError"},t),t.requestTimeout);
});

test("public pages do not prompt for sign-in and logs exclude response bodies", () => {
  const t = translations.en;
  assert.equal(getPublicContentErrorMessage({status:403},t),t.serviceUnavailable);
  const log = formatErrorForLog({status:500,message:"private", detail:"private"});
  assert.match(log, /500/);
  assert.doesNotMatch(log, /private/);
});
