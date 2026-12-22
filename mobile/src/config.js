const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
export const SUPPORT_EMAIL =
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || "";

export const API_BASE_URL = (
  configuredApiUrl || "https://vaxinsight-api.onrender.com/api/v1"
).replace(/\/+$/, "");
