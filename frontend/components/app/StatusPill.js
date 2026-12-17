export function StatusPill({ children, tone = "accent" }) {
  return <span className={`pill${tone ? ` ${tone}` : ""}`}>{children}</span>;
}
