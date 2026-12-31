import { API_BASE_URL } from "../config";
import { emitToastEvent } from "../utils/toastEvents";

export class ApiError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

// The hosted Render service may need time to wake from an idle state.
const REQUEST_TIMEOUT_MS = 60_000;

function normalizeDetail(detail) {
  if (typeof detail === "string") return detail;
  if (detail !== undefined && detail !== null) return JSON.stringify(detail);
  return "Request failed";
}

function withQuery(path, params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return query ? `${path}?${query}` : path;
}

const inFlight = new Map();

function request(path, options = {}) {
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
  const multipart = Boolean(options.multipart);
  const controller = typeof AbortController === "undefined" ? null : new AbortController();
  const timeout = controller
    ? setTimeout(() => controller.abort(), options.timeout || REQUEST_TIMEOUT_MS)
    : null;

  let response;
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
    const payload = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      const detail = payload?.detail;
      const apiError = new ApiError(normalizeDetail(detail), response.status, detail);
      if (!options.silent) emitToastEvent({ type: "api:error", error: apiError });
      throw apiError;
    }

    if (!options.silent && (options.method || "GET") !== "GET") {
      emitToastEvent({
        type: "api:success",
        method: (options.method || "GET").toUpperCase(),
        path,
      });
    }

    return payload;
  } catch (error) {
    if (error?.name === "AbortError") {
      const timeoutError = new ApiError("Request timed out", 408);
      if (!options.silent) emitToastEvent({ type: "api:error", error: timeoutError });
      throw timeoutError;
    }
    if (error instanceof ApiError) throw error;

    const rawMessage = error?.message || "Network request failed";
    const networkError = new ApiError(
      `Cannot reach the VaxInfo API at ${API_BASE_URL}: ${rawMessage}`,
      0,
      rawMessage,
    );
    networkError.code = "NETWORK_ERROR";
    networkError.cause = error;
    if (!options.silent) emitToastEvent({ type: "api:error", error: networkError });
    throw networkError;
  } finally {
    if (timeout) clearTimeout(timeout);
  }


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
function knowledge(path, force = false) {
  const cached = knowledgeCache.get(path);
  if (!force && cached && cached.expires > Date.now()) return cached.value;
  const value = request(path);
  value.catch(() => {
    if (knowledgeCache.get(path)?.value === value) knowledgeCache.delete(path);
  });
  if (knowledgeCache.size >= 24) knowledgeCache.delete(knowledgeCache.keys().next().value);
  knowledgeCache.set(path, { value, expires: Date.now() + 300000 });
  return value;
}

export const api = {
  emailChoice: token => request("/lifecycle", {token}),
  setEmailChoice: (token,enabled) => request("/lifecycle", {method:"PUT",token,body:{enabled}}),
  ideas: token => request("/feedback", {token}),
  submitIdea: (token,body) => request("/feedback", {token,body,method:"POST"}),
  vote: (token,id) => request("/feedback/" + id + "/vote", {token,method:"POST"}),
  moderateIdea: (token,id,status) => request("/feedback/" + id, {token,method:"PATCH",body:{status}}),
  countUsage: event => request("/metrics/events", {method:"POST", body:{consent:true,event}, silent:true}),
  usageSummary: token => request("/metrics/events", {token}),
  faqList: (locale, scope="public", token) => request((scope==="public" ? "/faqs" : scope==="review" ? "/review/faqs" : "/admin/faqs")+"?locale="+encodeURIComponent(locale),{token}),
  faqSave: (token, id, body) => request(id ? `/admin/faqs/${id}` : "/admin/faqs",{token,method:id?"PUT":"POST",body}),
  faqDecision: (token,id,version,action) => request(`/${action==="approve"?"review":"admin"}/faqs/${id}/${action}`,{token,method:"POST",body:{version}}),

  reportArticle: (token,id,body) => request(`/vaccine-content/${id}/reports`,{method:"POST",token,body}),
  articleReports: (token,before) => request(withQuery("/admin/article-reports",{before}),{token}),
  decideArticleReport: (token,id,body) => request(`/admin/article-reports/${id}/decision`,{method:"POST",token,body}),
  guestAlertSettings: (action,body) => request(`/guest-alerts/${action}`,{method:"POST",body}),
  askGuestExpert: body => request("/guest-human-questions", {method:"POST", body}),
  trackGuestExpert: body => request("/guest-human-questions/track", {method:"POST", body}),
  guestCase: (credentials, addition) => request(addition ? "/guest-follow-up/message" : "/guest-follow-up/read", {
    method: "POST", body: { ...credentials, ...addition },
  }),
  staffGuestCase: (token, id, addition) => request(`/assignments/${id}/guest-follow-up${addition ? "/approve" : ""}`, {
    token, method: addition ? "POST" : "GET", body: addition,
  }),
  factCheckQueue: (token, offset) => request(withQuery("/private-fact-checks", { offset }), { token }),
  factCheckStaff: (token, id, offset) => request(withQuery(`/private-fact-checks/${id}/eligible`, { offset }), { token }),
  factCheckDetail: (token, id) => request(`/narratives/${id}/private-fact-check`, { token }),
  factCheckAction: (token, id, action, body) => request(`/narratives/${id}/private-fact-check/${action}`, {
    method: ["draft", "assignment"].includes(action) ? "PUT" : "POST", token, body,
  }),
  login: (body, headers) => request("/auth/login", { method: "POST", body, headers }),
  requestLoginCode: (email) =>
    request("/auth/login-code/request", { method: "POST", body: { email } }),
  loginWithCode: (body, headers) =>
    request("/auth/login-code/verify", { method: "POST", body, headers }),
  register: (body) => request("/auth/register", { method: "POST", body }),
  acceptInvitation: (body, headers) =>
    request("/auth/invitations/accept", { method: "POST", body, headers }),
  requestPasswordReset: (body) =>
    request("/auth/password-reset/request", { method: "POST", body }),
  confirmPasswordReset: (body) =>
    request("/auth/password-reset/confirm", { method: "POST", body }),
  verifyEmail: (body, headers) =>
    request("/auth/email/verify", { method: "POST", body, headers }),
  resendEmailVerification: (email) =>
    request("/auth/email/verify/resend", {
      method: "POST",
      body: { email },
    }),
  changePassword: (token, body) =>
    request("/auth/password/change", { method: "POST", body, token }),
  updateProfile: (token, body) =>
    request("/auth/me", { method: "PATCH", body, token }),
  deleteAccount: (token, currentPassword) =>
    request("/auth/me", {
      method: "DELETE",
      token,
      body: { current_password: currentPassword },
    }),
  refresh: (refreshToken) =>
    request("/auth/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
      silent: true,
    }),
  listSessions: token => request("/auth/sessions", { token }),
  revokeSession: (token, id) =>
    request(`/auth/sessions/${encodeURIComponent(id)}`, { method: "DELETE", token }),
  biometricLogout: (refreshToken, token) =>
    request("/auth/biometric/logout", {
      method: "POST", token, body: { refresh_token: refreshToken },
    }),
  biometricLogin: (grant, headers) =>
    request("/auth/biometric/login", { method: "POST", headers, body: { grant } }),
  logoutAll: token => request("/auth/logout-all", { method: "POST", token }),
  logout: (refreshToken, token) =>
    request("/auth/logout", {
      method: "POST",
      body: { refresh_token: refreshToken },
      token,
    }),
  getMe: (token) => request("/auth/me", { token }),
  getNotificationPreferences: readPreferences,
  updateNotificationPreferences: writePreferences,
  registerNotificationDevice: (token, body) =>
    request("/notifications/devices", { method: "POST", body, token }),
  deleteNotificationDevice: (token, deviceId) =>
    request(`/notifications/devices/${deviceId}`, { method: "DELETE", token }),
  getOwnerQuestionCounts: (token) => request("/dashboard/question-counts", { token }),
  getPersonalDashboardSummary: (token) =>
    request("/dashboard/summary", { token }),
  createInvitation: (token, body) =>
    request("/auth/invitations", { method: "POST", body, token }),
  listAdminUsers: (token, params) =>
    request(withQuery("/admin/users", params), { token }),
  getAdminUser: (token, userId) => request(`/admin/users/${userId}`, { token }),
  updateAdminUserStatus: (token, userId, body) =>
    request(`/auth/admin/users/${userId}/status`, {
      method: "PATCH",
      body,
      token,
    }),
  updateAdminUserRole: (token, userId, body) =>
    request(`/auth/admin/users/${userId}/role`, {
      method: "PATCH",
      body,
      token,
    }),
  getAdminUserPermissions: (token, userId) =>
    request(`/admin/users/${userId}/permissions`, { token }),
  listAdminInvitations: (token, params) =>
    request(withQuery("/admin/invitations", params), { token }),
  getAdminInvitation: (token, invitationId) =>
    request(`/admin/invitations/${invitationId}`, { token }),
  revokeAdminInvitation: (token, invitationId) =>
    request(`/admin/invitations/${invitationId}/revoke`, {
      method: "POST",
      token,
    }),
  deleteAdminInvitation: (token, invitationId) =>
    request(`/admin/invitations/${invitationId}`, {
      method: "DELETE",
      token,
    }),
  getAdminDashboardSummary: (token) =>
    request("/admin/dashboard/summary", { token }),
  listAdminAuditEvents: (token, params) =>
    request(withQuery("/admin/audit-events", params), { token }),
  listAdminPermissions: (token) => request("/admin/permissions", { token }),
  listAdminRoles: (token) => request("/admin/roles", { token }),
  getAdminRole: (token, role) => request(`/admin/roles/${role}`, { token }),
  createVaccineContent: (token, body) =>
    request("/admin/vaccine-content", { method: "POST", body, token }),
  listAdminVaccineContent: (token, params) =>
    request(withQuery("/admin/vaccine-content", params), { token }),
  updateVaccineContent: (token, contentId, body) =>
    request(`/admin/vaccine-content/${contentId}`, { method: "PUT", body, token }),
  deleteVaccineContent: (token, contentId) =>
    request(`/admin/vaccine-content/${contentId}`, { method: "DELETE", token }),
  importArticleDrafts: (token) =>
    request("/admin/vaccine-content/import-articles", { method: "POST", token }),
  listVaccineContent: (params) =>
    request(withQuery("/vaccine-content", params)),
  ...(typeof __DEV__ !== "undefined" && __DEV__ ? {
    previewArticles: code => request("/development/article-preview", {
      method: "POST", headers: { "X-Preview-Code": code }, silent: true,
    }),
  } : {}),
  listArticles: (language) => request(withQuery("/vaxinfo/articles", { language })),
  getArticle: (slug, language) => request(withQuery(`/vaxinfo/articles/${encodeURIComponent(slug)}`, { language })),
  listVaxInfoKnowledge: (params, force = false) =>
    knowledge(withQuery("/vaxinfo/knowledge", params), force),
  getVaccineContent: (contentId) =>
    request(`/vaccine-content/${contentId}`),
  createQuestion: (token, body, headers) =>
    request("/questions", { method: "POST", body, token, headers }),
  askHuman: (token, body) => request("/human-questions", {method:"POST", token, body}),
  humanQueue: token => request("/review/human-questions", {token}),
  answerHuman: (token, id, body) => request(`/review/human-questions/${id}/answer`, {method:"POST", token, body}),
  listQuestions: (token, params) => request(withQuery("/questions", params), { token }),
  getQuestion: (token, questionId) =>
    request(`/questions/${questionId}`, { token }),
  getPublicQuestion: (questionId) =>
    request(`/questions/${questionId}/public`),
  requestQuestionAnalysis: (token, questionId, external_ai = false) =>
    request(`/questions/${questionId}/analysis`, {
      body: { external_ai },
      method: "POST",
      token,
    }),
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
  listNarratives: (token, params) =>
    request(withQuery("/narratives", params), { token }),
  listPublishedNarratives: (params) =>
    request(withQuery("/narratives/published", params)),
  getNarrative: (token, narrativeId) =>
    request(`/narratives/${narrativeId}`, { token }),
  getNarrativeHistory: (token, narrativeId, params) =>
    request(withQuery(`/narratives/${narrativeId}/history`, params), { token }),
  createNarrative: (token, body, headers) =>
    request("/narratives", { method: "POST", body, token, headers }),
  trackNarrative: (body) =>
    request("/narratives/track", { method: "POST", body }),
  getNarrativeTracking: (token, narrativeId) =>
    request(`/narratives/${narrativeId}/tracking`, { token }),
  importNarratives: (token, file) => {
    const form = new FormData();
    form.append("file", {
      uri: file.uri,
      name: file.name || "narratives.csv",
      type: file.mimeType || "application/octet-stream",
    });
    return request("/admin/narratives/import", {
      method: "POST",
      body: form,
      multipart: true,
      token,
    });
  },
  updateNarrative: (token, narrativeId, body) =>
    request(`/narratives/${narrativeId}`, { method: "PATCH", body, token }),
  assignmentOptions: (token, kind, offset) => request(withQuery("/reviews/assignment-options", { kind, offset }), { token }),
  createAssignment: (token, narrativeId, body) => request(`/narratives/${narrativeId}/assignment`, { method: "POST", token, body }),
  listAssignments: (token, params) =>
    request(withQuery("/reviews/assignments", params), { token }),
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
    request(withQuery(`/reviews/assignments/${assignmentId}/history`, params), { token }),
  getAnalysisDatasetSummary: (token) =>
    request("/analysis/dataset-summary", { token }),
  getAnalysisModel: (token) => request("/analysis/model", { token }),
  getGlobalAnalysisExplanation: (token, params) =>
    request(withQuery("/analysis/explanations/global", params), { token }),
  predictAnalysis: (token, body) =>
    request("/analysis/predict", { method: "POST", body, token }),
  getLocalAnalysisExplanation: (token, body) =>
    request("/analysis/explanations/local", { method: "POST", body, token }),
};
