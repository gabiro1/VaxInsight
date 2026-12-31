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
test("private one-to-one question destinations are removed from the active app", () => {
  for (const role of ["community_member","chw","reviewer","administrator"]) {
    assert.equal(mayAsk({role}), ["community_member", "chw"].includes(role));
    assert.equal(mayReview({role}), role === "reviewer");
  }
  assert.equal(mayAsk(null),false);
  assert.equal(mayReview({role:"reviewer",is_active:false}),false);
  assert.deepEqual(Object.keys(humanCopy("en")),Object.keys(humanCopy("rw")));
  const read = name => fs.readFileSync(path.join(__dirname,"../src",name),"utf8");
  assert.doesNotMatch(read("components/BottomTabBar.js"), /route: "HumanQueue"|route: "AskHuman"/);
  assert.doesNotMatch(read("navigation/RootNavigator.js"), /name="AskHuman"|name="HumanQueue"/);
  assert.match(read("components/BottomTabBar.js"), /route: "QuestionReviewQueue"/);
  assert.match(read("screens/QuestionListScreen.js"), /navigate\("QuestionDetail"/);
});
