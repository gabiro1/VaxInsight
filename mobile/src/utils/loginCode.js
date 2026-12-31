import { getErrorMessage } from "./errors";

export const REMEMBERED_EMAIL_KEY = "@vaxinfo/login-email";
export const LOGIN_CODE_RESEND_SECONDS = 60;

export function getLoginCodeErrorMessage(error, t, copy) {
  const detail = typeof error?.detail === "string" ? error.detail : error?.message;
  if (detail === "Too many incorrect codes. Please request a new sign-in code") {
    return copy.tooManyAttempts;
  }
  if (detail === "The sign-in code is invalid or has expired") {
    return copy.invalidCode;
  }
  return getErrorMessage(error, t);
}

export function normalizeCodeInput(value) {
  return String(value || "").replace(/\D/g, "").slice(0, 6);
}
