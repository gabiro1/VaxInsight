const current = ["Direct Answer", "Detailed Explanation", "Scientific Background", "Benefits", "Possible Side Effects", "Safety and Precautions", "Evidence and References"];
const legacy = ["Direct Answer", "Explanation", "What You Should Do", "Important Considerations", "Sources and References"];

export function assistantSections(answer) {
  if (typeof answer !== "string" || !answer.startsWith("### Direct Answer\n")) return null;
  const parts = answer.split(/^### /m).slice(1);
  const headings = parts.length === current.length ? current : legacy;
  if (parts.length !== headings.length) return null;
  const sections = parts.map((part, i) => {
    const end = part.indexOf("\n");
    return { title: part.slice(0, end), body: part.slice(end + 1).trim() };
  });
  return sections.every((section, i) => section.title === headings[i] && section.body) ? sections : null;
}


export function hideSourceReferences(value) {
  if (typeof value !== "string") return value;
  return value
    .split(/^### (?:Evidence and References|Sources and References)/m)[0]
    .split("\n")
    .filter((line) => !/^\s*(sources?|references?)\s*:/i.test(line))
    .join("\n")
    .replace(/\b(?:sources?|references?)\s*:.*$/gim, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

