const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "/api/v1" : "http://localhost:8000/api/v1")
).replace(/\/$/, "");

export function countVisit() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  return fetch(API_BASE_URL + "/metrics/public-visit", {
    signal: controller.signal, method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ consent: true }),
  }).catch(() => {}).finally(() => clearTimeout(timer));
}

const REQUEST_TIMEOUT_MS = 60_000;

export class ApiError extends Error {
  constructor(message, status = 0, detail = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

function normalizeDetail(detail) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || item?.message || "Invalid value")
      .join(". ");
  }
  if (detail && typeof detail === "object") {
    return detail.message || JSON.stringify(detail);
  }
  return "Request failed. Please try again.";
}

function withQuery(path, params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return query ? `${path}?${query}` : path;
}

const inFlight = new Map();

export function request(path, options = {}) {
  if ((options.method || "GET") !== "GET" || options.body) {
    inFlight.clear();
    return executeRequest(path, options);
  }
  const key = JSON.stringify([path, options.token, options.headers, options.timeout]);
  if (!inFlight.has(key)) {
    const pending = executeRequest(path, options).finally(() => {
      if (inFlight.get(key) === pending) inFlight.delete(key);
    });
    inFlight.set(key, pending);
  }
  return inFlight.get(key);
}

async function executeRequest(path, options = {}) {
  const controller = typeof AbortController === "undefined" ? null : new AbortController();
  const timeout = controller
    ? setTimeout(() => controller.abort(), options.timeout || REQUEST_TIMEOUT_MS)
    : null;
  const multipart = Boolean(options.multipart);

  let response, payload;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || "GET",
      headers: {
        Accept: "application/json",
        ...(options.body && !multipart ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...options.headers,
      },
      body: multipart ? options.body : options.body ? JSON.stringify(options.body) : undefined,
      signal: controller?.signal,
    });
    const contentType = response.headers.get("content-type") || "";
    payload = contentType.includes("application/json")
      ? await response.json()
      : null;
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new ApiError("The request timed out. Please try again.", 408);
    }
    throw new ApiError(
      "VaxInfo could not reach the API. Check that the backend is running.",
      0,
      error,
    );
  } finally {
    if (timeout) clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new ApiError(normalizeDetail(payload?.detail), response.status, payload?.detail);
  }

  return payload;
}

// Only one signed-in session can own the short-lived preferences cache.
let preferences;
export function clearPreferences() {
  preferences = undefined;
}

function readPreferences(token) {
  if (preferences && preferences.token === token && preferences.expires > Date.now()) return preferences.value;
  const value = request("/notifications/preferences", { token }).catch(error => {
    if (preferences?.value === value) clearPreferences();
    throw error;
  });
  preferences = { token, value, expires: Date.now() + 60000 };
  return value;
}

async function writePreferences(token, body) {
  clearPreferences();
  try {
    return await request("/notifications/preferences", { method: "PATCH", body, token });
  } finally {
    clearPreferences();
  }
}

// Public knowledge only. Never store questions or responses in this cache.
const knowledgeCache = new Map();
function knowledge(path) {
  const cached = knowledgeCache.get(path);
  if (cached && cached.expires > Date.now()) return cached.value;
  const value = request(path).catch(error => {
    if (knowledgeCache.get(path)?.value === value) knowledgeCache.delete(path);
    throw error;
  });
  if (knowledgeCache.size >= 24) knowledgeCache.delete(knowledgeCache.keys().next().value);
  knowledgeCache.set(path, { value, expires: Date.now() + 300000 });
  return value;
}

export const api = {
  faqList: (locale, scope="public", token) => request((scope==="public" ? "/faqs" : scope==="review" ? "/review/faqs" : "/admin/faqs")+"?locale="+encodeURIComponent(locale),{token}),
  faqSave: (token, id, body) => request(id ? `/admin/faqs/${id}` : "/admin/faqs",{token,method:id?"PUT":"POST",body}),
  faqDecision: (token,id,version,action) => request(`/${action==="approve"?"review":"admin"}/faqs/${id}/${action}`,{token,method:"POST",body:{version}}),

  login: (body) => request("/auth/login", { method: "POST", body }),
  register: (body) => request("/auth/register", { method: "POST", body }),
  refresh: (refreshToken) =>
    request("/auth/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
    }),
  logout: (refreshToken, token) =>
    request("/auth/logout", {
      method: "POST",
      body: { refresh_token: refreshToken },
      token,
    }),
  getMe: (token) => request("/auth/me", { token }),
  acceptInvitation: (body) =>
    request("/auth/invitations/accept", { method: "POST", body }),
  requestPasswordReset: (body) =>
    request("/auth/password-reset/request", { method: "POST", body }),
  confirmPasswordReset: (body) =>
    request("/auth/password-reset/confirm", { method: "POST", body }),
  verifyEmail: (body) => request("/auth/email/verify", { method: "POST", body }),
  resendEmailVerification: (email) =>
    request("/auth/email/verify/resend", {
      method: "POST",
      body: { email },
    }),
  updateProfile: (token, body) =>
    request("/auth/me", { method: "PATCH", body, token }),
  changePassword: (token, body) =>
    request("/auth/password/change", { method: "POST", body, token }),
  deleteAccount: (token, currentPassword) =>
    request("/auth/me", { method: "DELETE", body: { current_password: currentPassword }, token }),

  getPersonalDashboardSummary: (token) => request("/dashboard/summary", { token }),
  createNarrative: (token, body) =>
    request("/narratives", { method: "POST", body, token }),
  listNarratives: (token, params) =>
    request(withQuery("/narratives", params), { token }),
  getNarrative: (token, narrativeId) =>
    request(`/narratives/${narrativeId}`, { token }),
  updateNarrative: (token, narrativeId, body) =>
    request(`/narratives/${narrativeId}`, { method: "PATCH", body, token }),
  getNarrativeHistory: (token, narrativeId, params) =>
    request(withQuery(`/narratives/${narrativeId}/history`, params), { token }),
  getNarrativeTracking: (token, narrativeId) =>
    request(`/narratives/${narrativeId}/tracking`, { token }),
  trackNarrative: (body) => request("/narratives/track", { method: "POST", body }),
  listPublishedNarratives: (params) =>
    request(withQuery("/narratives/published", params)),

  createQuestion: (token, body) =>
    request("/questions", { method: "POST", body, token }),
  listThreads: (token, params) => request(withQuery("/questions/threads", params), { token }),
  listQuestions: (token, params) => request(withQuery("/questions", params), { token }),
  getQuestion: (token, questionId) =>
    request(`/questions/${questionId}`, { token }),
  getPublicQuestion: (questionId) => request(`/questions/${questionId}/public`),
  requestQuestionAnalysis: (token, questionId, external_ai = false) =>
    request(`/questions/${questionId}/analysis`, { method: "POST", token, body: { external_ai } }),
  listQuestionReviewQueue: (token, params) => request(withQuery("/review/questions", params), { token }),
  getQuestionForReview: (token, questionId) =>
    request(`/review/questions/${questionId}`, { token }),
  guestReviewStatus: (receipt) =>
    request("/questions/guest/review-status", { method: "POST", body: { receipt } }),
  addAnswerNote: (token, questionId, analysisId, note) =>
    request(`/review/questions/${questionId}/analyses/${analysisId}/notes`, {
      method: "POST", body: { note }, token,
    }),
  publishProfessionalResponse: (token, questionId, body) =>
    request(`/review/questions/${questionId}/response`, {
      method: "POST",
      body,
      token,
    }),

  listAssignments: (token, params) =>
    request(withQuery("/reviews/assignments", params), { token }),
  getAssignment: (token, assignmentId) =>
    request(`/reviews/assignments/${assignmentId}`, { token }),
  getAssignmentStatus: (token, assignmentId) =>
    request(`/reviews/assignments/${assignmentId}/status`, { token }),
  updateAssignmentStatus: (token, assignmentId, body) =>
    request(`/reviews/assignments/${assignmentId}/status`, {
      method: "POST",
      body,
      token,
    }),
  submitReview: (token, assignmentId, body) =>
    request(`/reviews/assignments/${assignmentId}/review`, {
      method: "POST",
      body,
      token,
    }),
  getReviewHistory: (token, assignmentId, params) =>
    request(withQuery(`/reviews/assignments/${assignmentId}/history`, params), {
      token,
    }),
  reassignAssignment: (token, narrativeId, body) =>
    request(`/narratives/${narrativeId}/assignment/reassign`, {
      method: "POST",
      body,
      token,
    }),
  revokeAssignment: (token, narrativeId, body) =>
    request(`/narratives/${narrativeId}/assignment/revoke`, {
      method: "POST",
      body,
      token,
    }),

  getAnalysisDatasetSummary: (token) =>
    request("/analysis/dataset-summary", { token }),
  getAnalysisModel: (token) => request("/analysis/model", { token }),
  getGlobalAnalysisExplanation: (token, params) =>
    request(withQuery("/analysis/explanations/global", params), { token }),
  predictAnalysis: (token, body) =>
    request("/analysis/predict", { method: "POST", body, token }),
  getLocalAnalysisExplanation: (token, body) =>
    request("/analysis/explanations/local", { method: "POST", body, token }),

  listVaccineContent: (params) =>
    request(withQuery("/vaccine-content", params)),
  listArticles: (language) => request(withQuery("/vaxinfo/articles", { language })),
  getArticle: (slug, language) => request(withQuery(`/vaxinfo/articles/${encodeURIComponent(slug)}`, { language })),
  listVaxInfoKnowledge: (params) =>
    knowledge(withQuery("/vaxinfo/knowledge", params)),
  getVaccineContent: (contentId) => request(`/vaccine-content/${contentId}`),
  listAdminVaccineContent: (token, params) =>
    request(withQuery("/admin/vaccine-content", params), { token }),
  updateVaccineContent: (token, contentId, body) =>
    request(`/admin/vaccine-content/${contentId}`, { method: "PUT", body, token }),
  deleteVaccineContent: (token, contentId) =>
    request(`/admin/vaccine-content/${contentId}`, { method: "DELETE", token }),
  importArticleDrafts: (token) =>
    request("/admin/vaccine-content/import-articles", { method: "POST", token }),
  createVaccineContent: (token, body) =>
    request("/admin/vaccine-content", { method: "POST", body, token }),

  getNotificationPreferences: readPreferences,
  updateNotificationPreferences: writePreferences,
  registerNotificationDevice: (token, body) =>
    request("/notifications/devices", { method: "POST", body, token }),
  deleteNotificationDevice: (token, deviceId) =>
    request(`/notifications/devices/${deviceId}`, { method: "DELETE", token }),

  getAdminDashboardSummary: (token) =>
    request("/admin/dashboard/summary", { token }),
  listAdminUsers: (token, params) =>
    request(withQuery("/admin/users", params), { token }),
  getAdminUser: (token, userId) => request(`/admin/users/${userId}`, { token }),
  getAdminUserPermissions: (token, userId) =>
    request(`/admin/users/${userId}/permissions`, { token }),
  updateAdminUserStatus: (token, userId, body) =>
    request(`/auth/admin/users/${userId}/status`, { method: "PATCH", body, token }),
  updateAdminUserRole: (token, userId, body) =>
    request(`/auth/admin/users/${userId}/role`, { method: "PATCH", body, token }),
  createInvitation: (token, body) =>
    request("/auth/invitations", { method: "POST", body, token }),
  listAdminInvitations: (token, params) =>
    request(withQuery("/admin/invitations", params), { token }),
  getAdminInvitation: (token, invitationId) =>
    request(`/admin/invitations/${invitationId}`, { token }),
  revokeAdminInvitation: (token, invitationId) =>
    request(`/admin/invitations/${invitationId}/revoke`, { method: "POST", token }),
  deleteAdminInvitation: (token, invitationId) =>
    request(`/admin/invitations/${invitationId}`, { method: "DELETE", token }),
  listAdminAuditEvents: (token, params) =>
    request(withQuery("/admin/audit-events", params), { token }),
  listAdminPermissions: (token) => request("/admin/permissions", { token }),
  listAdminRoles: (token) => request("/admin/roles", { token }),
  getAdminRole: (token, role) => request(`/admin/roles/${role}`, { token }),
  importNarratives: (token, file) => {
    const form = new FormData();
    form.append("file", file);
    return request("/admin/narratives/import", {
      method: "POST",
      body: form,
      multipart: true,
      token,
    });
  },
};

export function getApiErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Please try again.";
}
