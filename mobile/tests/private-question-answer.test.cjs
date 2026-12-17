const assert = require("node:assert/strict");
const test = require("node:test");
const {answerLabels, buildPrivateAnswer, categories, citationUrl} = require("../src/utils/privateQuestionAnswer.js");

test("expert answer preserves ordered sources and optional routing correction", () => {
  const source = {title:" Lab ", publisher:" Synthetic ", url:"https://example.invalid"};
  const body = buildPrivateAnswer(" Answer ", [source], "records");
  assert.deepEqual(body, {response:"Answer", citations:[{title:"Lab",publisher:"Synthetic",url:"https://example.invalid/"}],routing_category:"records"});
  assert.deepEqual(buildPrivateAnswer("Answer",[],null), {response:"Answer", citations:[]});
  assert.equal(buildPrivateAnswer("Answer",[source,source],null), null);
  for (const url of ["http://example.invalid","https://user@example.invalid","file:///tmp/example"]) {
    assert.equal(citationUrl(url), null);
    assert.equal(buildPrivateAnswer("Answer",[{...source,url}],null),null);
  }
});
test("all operational labels resolve in the three expert interfaces", () => {
  for (const key of [...categories,"references","routing","publisher","invalid"]) {
    const labels = ["en","rw","fr"].map(locale => answerLabels(locale)[key]);
    assert.ok(labels.every(Boolean));
    assert.equal(new Set(labels).size,3);
  }
});
