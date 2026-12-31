const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

test("mobile vaccine information reads the authoritative VaxInfo endpoint", () => {
  const client = read("src/api/client.js");
  const screen = read("src/screens/OfficialVaccineInfoScreen.js");
  assert.match(client, /listVaxInfoKnowledge/);
  assert.match(client, /\/vaxinfo\/knowledge/);
  assert.match(screen, /api\.listVaxInfoKnowledge/);
});

test("mobile question flow renders the source-grounded XAI answer contract", () => {
  const composer = read("src/screens/QuestionComposerScreen.js");
  const detail = read("src/screens/QuestionDetailScreen.js");
  assert.match(composer, /api\.createQuestion/);
  assert.match(composer, /analysis\.explanation/);
  assert.match(composer, /assistantSections\(detail\.latest_analysis\.answer\)/);
  assert.match(composer, /answer=\{message\.structuredAnswer\}/);
  assert.match(composer, /explanation:\s*hideSourceReferences\(/);
  const renderer = read("src/screens/AssistantSections.js");
  assert.match(renderer, /hideSources\s*=\s*true/);
  assert.match(renderer, /hideSources\s*\?\s*sections\.slice\(0, -1\)/);
  assert.match(detail, /visibleAnalysis\.explanation/);
});

test("both answer formats retain evidence but hide references in chat", async () => {
  const { assistantSections, hideSourceReferences } = await import("../src/utils/assistantSections.js");
  const reference = "https://example.org/reference";
  for (const headings of [
    ["Direct Answer", "Explanation", "What You Should Do", "Important Considerations", "Sources and References"],
    ["Direct Answer", "Detailed Explanation", "Scientific Background", "Benefits", "Possible Side Effects", "Safety and Precautions", "Evidence and References"],
  ]) {
    const answer = headings.map((heading, i) =>
      "### " + heading + "\n" + (i === headings.length - 1 ? reference : "Body " + i)
    ).join("\n\n");
    const sections = assistantSections(answer);
    assert.deepEqual(sections.map(section => section.title), headings);
    assert.equal(sections.at(-1).body, reference);
    const visible = hideSourceReferences(answer);
    assert.ok(visible.includes("Body 1"));
    assert.ok(!visible.includes(reference));
    assert.ok(!visible.includes(headings.at(-1)));
  }
  assert.equal(hideSourceReferences("Explanation\nSources: " + reference), "Explanation");
});
