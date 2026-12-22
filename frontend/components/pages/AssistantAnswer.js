import { assistantSections, hideSourceReferences } from "./assistantSections";
export function AssistantAnswer({answer}) {
  const sections = assistantSections(answer);
  if (!sections) return <p className="bodyCopy">{hideSourceReferences(answer)}</p>;
  return sections.slice(0, -1).map(({title, body}) => (
    <section key={title}><h3>{title}</h3><p style={{whiteSpace:"pre-line"}}>{hideSourceReferences(body)}</p></section>
  ));
}
