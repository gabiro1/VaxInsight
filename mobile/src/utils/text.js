export function sanitizeDisplayText(value) {
  if (typeof value !== "string") return value;

  return value.replace(/\s*\u2014+\s*/g, ", ");
}

export function sanitizeDisplayChildren(children) {
  if (typeof children === "string") return sanitizeDisplayText(children);
  if (Array.isArray(children)) return children.map(sanitizeDisplayChildren);
  return children;
}
