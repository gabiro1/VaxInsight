const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("login validates email and password per field", () => {
  const login = read("src/screens/LoginScreen.js");
  const validation = read("src/utils/authValidation.js");

  assert.match(login, /validateLoginForm/);
  assert.match(login, /error=\{fieldError\("email"\)\}/);
  assert.match(login, /error=\{fieldError\("password"\)\}/);
  assert.match(validation, /errors\.email = emailError/);
  assert.match(validation, /errors\.password = passwordError/);
});

test("registration validates every field and enforces password rules", () => {
  const register = read("src/screens/RegisterScreen.js");
  const validation = read("src/utils/authValidation.js");
  const translations = read("src/i18n/translations.js");

  assert.match(register, /validateRegistrationForm/);
  assert.match(register, /error=\{fieldError\("fullName"\)\}/);
  assert.match(register, /error=\{fieldError\("email"\)\}/);
  assert.match(register, /error=\{fieldError\("password"\)\}/);
  assert.match(register, /error=\{fieldError\("confirmPassword"\)\}/);
  assert.match(validation, /MIN_REGISTRATION_PASSWORD_LENGTH = 8/);
  assert.match(validation, /MAX_PASSWORD_LENGTH = 128/);
  assert.match(validation, /passwordUppercaseRequired/);
  assert.match(validation, /passwordLowercaseRequired/);
  assert.match(validation, /passwordNumberRequired/);
  assert.match(validation, /passwordSpecialRequired/);
  assert.match(validation, /errors\.confirmPassword = t\.passwordMismatch/);
  assert.match(translations, /passwordRequired: "Password is required\."/);
  assert.match(translations, /passwordMinLength: "Password must be at least 8 characters\."/);
  assert.match(translations, /emailRequired: "Email address is required\."/);
});

test("email verification validates the email and six-digit code per field", () => {
  const verify = read("src/screens/VerifyEmailScreen.js");
  const validation = read("src/utils/authValidation.js");

  assert.match(verify, /validateVerificationForm/);
  assert.match(verify, /error=\{fieldError\("otp"\)\}/);
  assert.match(verify, /error=\{fieldError\("email"\)\}/);
  assert.match(verify, /value\.replace\(\/\\D\/g, ""\)/);
  assert.match(validation, /verificationCodeRequired/);
  assert.match(validation, /verificationCodeInvalid/);
});
