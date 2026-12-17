export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="workspaceHeader">
      <div>
        {eyebrow ? <p className="sectionLabel">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="workspaceHeaderActions">{actions}</div> : null}
    </div>
  );
}
