const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
export const OPERATOR_NAME = process.env.EXPO_PUBLIC_OPERATOR_NAME?.trim() || "Secure AI Labs";
export const OPERATOR_ADDRESS = process.env.EXPO_PUBLIC_OPERATOR_ADDRESS?.trim() || "Sonatube, Kicukiro, Kigali, Rwanda";
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || "info@secureailabs.org";

export const API_BASE_URL = (
  configuredApiUrl || (__DEV__ ? "http://10.0.2.2:8000/api/v1" : "https://unconfigured.invalid/api/v1")
).replace(/\/+$/, "");
