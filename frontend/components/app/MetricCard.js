import { Icon } from "../icons/Icon";

export function MetricCard({ label, value, icon }) {
  return (
    <article className="metricCard">
      <div className="metricCardTop">
        <span className="metricCardIcon"><Icon name={icon} size={20} /></span>
      </div>
      <div>
        <div className="metricCardValue">{value}</div>
        <div className="metricCardLabel">{label}</div>
      </div>
    </article>
  );
}
