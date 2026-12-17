function explainError(error) {
  if (error?.status === 400) {
    return "The server understood the request, but the submitted data or action is invalid.";
  }
  if (error?.status === 401) {
    return "Authentication failed because the credentials or session token was rejected.";
  }
  if (error?.status === 403) {
    return "The account is authenticated but is not allowed to perform this action.";
  }
  if (error?.status === 404) {
    return "The requested resource or endpoint could not be found.";
  }
  if (error?.status === 408) {
    return "The request took too long and was stopped before a response completed.";
  }
  if (error?.status === 409) {
    return "The request conflicts with the current server state.";
  }
  if (error?.status === 422) {
    return "The submitted fields or request format failed server validation.";
  }
  if (error?.status === 429) {
    return "Too many requests were sent, so the server temporarily applied rate limiting.";
  }
  if (error?.status === 500) {
    return "The server encountered an unexpected internal error.";
  }
  if (error?.status === 503) {
    return "The service or one of its dependencies is temporarily unavailable.";
  }
  if (error?.code === "NOTIFICATIONS_NATIVE_BUILD_REQUIRED") {
    return "Push notifications require an installed native app build instead of Expo Go or web.";
  }
  if (error?.code === "ERR_NOTIFICATIONS_NETWORK_ERROR") {
    return "The device could not connect to the notification service.";
  }
  if (error?.code === "NETWORK_ERROR") {
    return "The device cannot reach the configured API. For a physical device, run the backend with --host 0.0.0.0, use the computer's current LAN IP, and allow TCP port 8000 through the firewall.";
  }
  if (error?.name === "TypeError") {
    return "The app could not complete the network connection.";
  }
  if (error?.name === "AbortError") {
    return "The operation was cancelled before it completed.";
  }
  return "The operation failed; inspect the raw error above for the underlying cause.";
}

export function getErrorMessage(error, t) {
  if (!error) return t.genericError;

  const metadata = [];
  if (typeof error.status === "number" && error.status > 0) {
    metadata.push(`HTTP ${error.status}`);
  }
  if (error.code) metadata.push(`code ${error.code}`);
  if (error.name && error.name !== "Error" && error.name !== "ApiError") {
    metadata.push(`type ${error.name}`);
  }

  let message = error.message;
  if (!message && error.detail !== undefined && error.detail !== null) {
    message =
      typeof error.detail === "string"
        ? error.detail
        : JSON.stringify(error.detail);
  }
  if (!message) message = t.genericError;

  const diagnostic = metadata.length
    ? `${metadata.join(" | ")}: ${message}`
    : message;
  return `${diagnostic} — Explanation: ${explainError(error)}`;
}

export function workflowError(error, t) {
  if (error?.status === 429) return t.workflowRateLimit;
  if ([401, 403].includes(error?.status)) return t.workflowDenied;
  if ([400, 422].includes(error?.status)) return t.workflowInvalid;
  return t.workflowUnavailable;
}

export function getPublicContentErrorMessage(error, t) {
  if (error?.status === 401 || error?.status === 403)
    return t.serviceUnavailable;
  if (
    [408, 502, 503, 504].includes(error?.status) ||
    error?.name === "TypeError"
  ) {
    return t.serviceUnavailable;
  }
  return getErrorMessage(error, t);
}

export function formatErrorForLog(error, context = "[VaxInfo]") {
  return `${context} ${getErrorMessage(error, { genericError: "Unknown error" })}`;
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
