const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { mayAsk, mayReview, sendHumanQuestion, humanCopy } = require("../src/utils/humanQuestions.js");

test("a signed-in human question bypasses chat even for a greeting and opens owner detail", async () => {
  const calls = [];
  const api = {askHuman: async (...args) => { calls.push(args); return {id:"synthetic"}; }};
  const dest = await sendHumanQuestion(api, "synthetic-token", " Hello ", "rw");
  assert.deepEqual(calls, [["synthetic-token",{content:"Hello",language:"rw"}]]);
  assert.deepEqual(dest, {name:"QuestionDetail",params:{questionId:"synthetic"}});
});
test("review and ask destinations match active roles and bilingual labels", () => {
  for (const role of ["community_member","chw","reviewer","administrator"]) {
    assert.equal(mayAsk({role}), role !== "administrator");
    assert.equal(mayReview({role}), role === "reviewer");
  }
  assert.equal(mayAsk(null),false);
  assert.equal(mayReview({role:"reviewer",is_active:false}),false);
  assert.deepEqual(Object.keys(humanCopy("en")),Object.keys(humanCopy("rw")));
  const read = name => fs.readFileSync(path.join(__dirname,"../src",name),"utf8");
  for (const name of ["Home","ReviewQueue"]) assert.match(read("screens/"+name+"Screen.js"), /mayReview\(user\).*navigate\("HumanQueue"\)/);
  assert.match(read("navigation/RootNavigator.js"), /mayAsk\(user\).*name="AskHuman"/);
  assert.match(read("screens/QuestionListScreen.js"), /navigate\("QuestionDetail"/);
});
