import Link from "next/link";
import { ArrowRight, FileText, Library, Sparkles } from "lucide-react";

import { Icon } from "../icons/Icon";
import { formatDate, humanize, statusTone } from "../../lib/format";
import { StatusPill } from "./StatusPill";

export function RecentNarratives({ items, title = "Recent narratives", actionLabel = "View all" }) {
  return (
    <section className="workspacePanel">
      <div className="panelHeader">
        <div><h2>{title}</h2><p>Status and ownership remain visible at a glance.</p></div>
        <Link className="panelLink" href="/narratives">{actionLabel}<ArrowRight size={15} /></Link>
      </div>
      <div className="dataList">
        {items.length === 0 ? <div className="emptyPanel"><FileText size={23} /><p>No narratives yet.</p></div> : items.map((item) => (
          <Link className="dataRow" href={`/narratives/${item.id}`} key={item.id}>
            <div className="dataRowCopy">
              <div className="dataRowTitle">{item.title || item.content?.slice(0, 72) || "Untitled narrative"}</div>
              <div className="dataRowMeta">{formatDate(item.updated_at || item.submitted_at)} <span aria-hidden="true">/</span> {item.version ? `v${item.version}` : humanize(item.review_status || item.status)}</div>
            </div>
            <StatusPill tone={item.tone || statusTone(item.review_status || item.status)}>{humanize(item.review_status || item.status)}</StatusPill>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function ResourceShortcut() {
  return (
    <section className="workspacePanel dark">
      <div className="panelHeader">
        <div><h2>Next useful step</h2><p>Keep the conversation moving.</p></div>
        <Sparkles size={20} color="#f4c1a5" />
      </div>
      <p className="bodyCopy" style={{ color: "var(--workspace-secondary)" }}>
        Browse approved information and learning materials before your next community conversation.
      </p>
      <div className="buttonRow" style={{ marginTop: 24 }}>
        <Link className="darkButton" href="/resources">Open resources <ArrowRight size={16} /></Link>
      </div>
    </section>
  );
}

export function EmptyWorkspace({ title, description, action, href = "/resources" }) {
  return (
    <div className="emptyState">
      <Library size={28} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <Link className="primaryButton" href={href} style={{ marginTop: 23 }}>{action}<ArrowRight size={16} /></Link> : null}
    </div>
  );
}

export function StatusLegend() {
  return (
    <div className="noticePanel">
      <FileText size={18} aria-hidden="true" />
      <span>Owners see status information only. Internal review notes and evidence remain inside the assigned review workspace.</span>
    </div>
  );
}
