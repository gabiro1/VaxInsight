export function formatDate(value, fallback = "Not available") {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function humanize(value) {
  if (!value) return "Not available";
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getInitials(value = "VaxInfo") {
  return String(value)
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function statusTone(value) {
  const status = String(value || "").toLowerCase();
  if (["active", "reviewed", "approved", "published", "success", "completed"].some((item) => status.includes(item))) {
    return "success";
  }
  if (["pending", "submitted", "draft", "assigned", "in_review", "in review", "warning"].some((item) => status.includes(item))) {
    return "warning";
  }
  return "accent";
}

export function pageItems(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.items || [];
}
