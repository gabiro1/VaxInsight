// Only display app-owned copy. Server details can contain personal data,
// internal identifiers, or developer diagnostics.
export function getErrorMessage(error, t, context = "") {
  const status = error?.status;
  const detail = typeof error?.detail === "string" ? error.detail : error?.message;
  if (error?.code === "NOTIFICATIONS_NATIVE_BUILD_REQUIRED") return t.notificationsBuildRequired;
  if (error?.code === "NOTIFICATIONS_PERMISSION_DENIED") return t.notificationsPermissionDenied;
  if (status === 408 || status === 504 || error?.name === "AbortError") return t.requestTimeout;
  if (status === 0 || ["NETWORK_ERROR", "ERR_NOTIFICATIONS_NETWORK_ERROR"].includes(error?.code)) {
    return t.networkError;
  }
  if (error instanceof TypeError && /network request failed|failed to fetch/i.test(error.message)) return t.networkError;
  if (status === 429) return t.rateLimited;
  if (status >= 500) return t.serviceUnavailable;
  if (status === 401 && context === "login") return t.invalidCredentials;

  switch (detail) {
    case "Incorrect email or password": return t.invalidCredentials;
    case "Current password is incorrect": return t.checkPassword;
    case "Your current password is required to permanently remove an account": return t.checkPassword;
    case "An account with this email already exists": return t.emailAlreadyRegistered;
    case "The email verification code is invalid or expired": return t.emailVerificationFailed;
    case "The password reset token is invalid or expired": return t.resetLinkExpired;
    case "The invitation is invalid or expired": return t.invitationLinkMissingTitle;
    case "Review assignment not found": return t.notFound;
  }

  if (status === 401) return t.sessionExpiredDescription;
  if (status === 403) return t.notAuthorized;
  if (status === 404 || status === 410) return t.notFound;
  if (status === 409) return t.conflict;
  if (status === 400 || status === 422) {
    const field = Array.isArray(error.detail) ? error.detail[0]?.loc?.slice?.(-1)?.[0] : null;
    if (field === "email") return t.invalidEmail;
    if (field === "verification_code") return t.verificationCodeInvalid;
    return t.invalidRequest;
  }
  return t.genericError;
}

export function workflowError(error, t) {
  return getErrorMessage(error, t);
}

export function getPublicContentErrorMessage(error, t) {
  if ([401, 403].includes(error?.status)) return t.serviceUnavailable;
  return getErrorMessage(error, t);
}

export function formatErrorForLog(error, context = "[VaxInfo]") {
  const status = Number.isInteger(error?.status) ? " HTTP " + error.status : "";
  const category = error?.code || error?.name || "Error";
  return context + status + " " + (/^[A-Za-z0-9_]{1,64}$/.test(category) ? category : "Error");
}

export function ownerNarrativeStatusLabel(narrative, t) {
  if (narrative?.publication_status === "published")
    return t.narrativePublished;
  return narrative?.review_status
    ? reviewStatusLabel(narrative.review_status, t)
    : narrativeStatusLabel(narrative?.status, t);
}

export function ownerNarrativeTone(narrative) {
  if (narrative?.publication_status === "published") return "success";
  if (narrative?.review_status === "reviewed") return "success";
  if (narrative?.review_status === "requires_escalation") return "warning";
  return "accent";
}

export function roleLabel(role, t) {
  const labels = {
    community_member: t.communityMember,
    chw: t.chw,
    reviewer: t.reviewer,
    administrator: t.administrator,
  };
  return labels[role] || role || t.communityMember;
}

export function accountStatusLabel(status, t) {
  return (
    {
      active: t.active,
      pending: t.pending,
      suspended: t.suspended,
      deactivated: t.deactivated,
      deleted: t.deleted,
    }[status] ||
    status ||
    t.pending
  );
}

export function invitationStatusLabel(status, t) {
  return (
    {
      pending: t.pending,
      accepted: t.accepted,
      revoked: t.revoked,
      expired: t.expired,
    }[status] ||
    status ||
    t.pending
  );
}

export function narrativeStatusLabel(status, t) {
  return (
    {
      submitted: t.submitted,
    }[status] ||
    status ||
    t.submitted
  );
}

export function reviewStatusLabel(status, t) {
  return (
    {
      pending: t.pendingReview,
      in_review: t.inReview,
      reviewed: t.reviewed,
      requires_escalation: t.requiresEscalation,
    }[status] ||
    status ||
    t.pendingReview
  );
}

export function assignmentStatusLabel(status, t) {
  return (
    {
      active: t.active,
      revoked: t.revoked,
    }[status] ||
    status ||
    t.active
  );
}

export function questionStatusLabel(status, t) {
  return (
    {
      pending: t.questionPending,
      awaiting_review: t.questionAwaitingReview,
      responded: t.questionResponded,
    }[status] ||
    status ||
    t.questionPending
  );
}

export function outcomeLabel(outcome, t) {
  return (
    {
      needs_further_review: t.needsFurtherReview,
      evidence_supports_claim: t.evidenceSupportsClaim,
      evidence_does_not_support_claim: t.evidenceDoesNotSupportClaim,
      insufficient_evidence: t.insufficientEvidence,
    }[outcome] ||
    outcome ||
    t.needsFurtherReview
  );
}

export function formatDate(value, language = "en") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const locales = {
    en: "en-US",
    rw: "rw-RW",
    fr: "fr-FR",
    ar: "ar",
    am: "am-ET",
    id: "id-ID",
    sw: "sw-KE",
    lg: "lg-UG",
  };
  return new Intl.DateTimeFormat(locales[language] || locales.en, {
    dateStyle: "medium",
  }).format(date);
}
