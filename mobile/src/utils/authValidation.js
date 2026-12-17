const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const MIN_REGISTRATION_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_FULL_NAME_LENGTH = 255;

function validateEmail(value, t) {
  const email = value.trim();
  if (!email) return t.emailRequired;
  if (!EMAIL_PATTERN.test(email)) return t.invalidEmail;
  return "";
}

export function validateEmailAddress(value, t) {
  return validateEmail(value, t);
}

function validatePassword(value, t, requireMinimumLength) {
  if (!value) return t.passwordRequired;
  if (requireMinimumLength && value.length < MIN_REGISTRATION_PASSWORD_LENGTH) {
    return t.passwordMinLength;
  }
  if (value.length > MAX_PASSWORD_LENGTH) return t.passwordMaxLength;
  if (requireMinimumLength && !/[A-Z]/.test(value)) {
    return t.passwordUppercaseRequired;
  }
  if (requireMinimumLength && !/[a-z]/.test(value)) {
    return t.passwordLowercaseRequired;
  }
  if (requireMinimumLength && !/\d/.test(value)) {
    return t.passwordNumberRequired;
  }
  if (requireMinimumLength && !/[^A-Za-z0-9\s]/.test(value)) {
    return t.passwordSpecialRequired;
  }
  return "";
}

export function validateNewPassword(value, t) {
  return validatePassword(value, t, true);
}

export function validateLoginForm({ email, password }, t) {
  const errors = {};
  const emailError = validateEmail(email, t);
  const passwordError = validatePassword(password, t, false);

  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  return errors;
}

export function validateRegistrationForm(
  { fullName, email, password, confirmPassword },
  t,
) {
  const errors = {};
  const normalizedName = fullName.trim();
  const emailError = validateEmail(email, t);
  const passwordError = validatePassword(password, t, true);

  if (!normalizedName) {
    errors.fullName = t.fullNameRequired;
  } else if (normalizedName.length > MAX_FULL_NAME_LENGTH) {
    errors.fullName = t.fullNameMaxLength;
  }
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  if (!confirmPassword) {
    errors.confirmPassword = t.confirmPasswordRequired;
  } else if (confirmPassword.length > MAX_PASSWORD_LENGTH) {
    errors.confirmPassword = t.confirmPasswordMaxLength;
  } else if (password !== confirmPassword) {
    errors.confirmPassword = t.passwordMismatch;
  }

  return errors;
}

export function validateVerificationForm({ email, otp }, t) {
  const errors = {};
  const emailError = validateEmail(email, t);
  const code = otp.trim();

  if (emailError) errors.email = emailError;
  if (!code) {
    errors.otp = t.verificationCodeRequired;
  } else if (!/^\d{6}$/.test(code)) {
    errors.otp = t.verificationCodeInvalid;
  }

  return errors;
}
