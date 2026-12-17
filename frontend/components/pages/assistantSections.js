const headings = ["Direct Answer", "Explanation", "What You Should Do", "Important Considerations", "Sources and References"];

export function assistantSections(answer) {
  if (typeof answer !== "string" || !answer.startsWith("### Direct Answer\n")) return null;
  const parts = answer.split(/^### /m).slice(1);
  if (parts.length !== headings.length) return null;
  const sections = parts.map((part, i) => {
    const end = part.indexOf("\n");
    return { title: part.slice(0, end), body: part.slice(end + 1).trim() };
  });
  return sections.every((section, i) => section.title === headings[i] && section.body) ? sections : null;
}
