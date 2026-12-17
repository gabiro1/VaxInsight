const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {guestQuestionCopy,validGuestReceipt} = require("../src/utils/guestQuestion.js");
const read = p => fs.readFileSync(require.resolve(p),"utf8");

test("guest receipt requires both credentials and all three interfaces explain private-code delivery", () => {
  const data = {reference:"12345678-1234-1234-1234-123456789abc",tracking_code:"x".repeat(43)};
  assert.ok(validGuestReceipt(data));
  for (const invalid of [{}, {...data,reference:"invalid"}, {...data,tracking_code:"short"}]) assert.equal(validGuestReceipt(invalid),false);
  for (const key of Object.keys(guestQuestionCopy("en"))) {
    assert.equal(new Set(["en","rw","fr"].map(l => guestQuestionCopy(l)[key])).size,3);
  }
});

test("guest home reaches ask, receipt and lookup; the expert uses the existing queue", async () => {
  assert.match(read("../src/screens/HomeScreen.js"), /navigate\("GuestExpertQuestion"\)/);
  assert.match(read("../src/navigation/RootNavigator.js"), /name="GuestExpertQuestion" component=\{GuestQuestionScreen\}/);
  const screen = read("../src/screens/GuestQuestionScreen.js");
  assert.match(screen, /setMode\("receipt"\)/);
  assert.match(screen, /setMode\("track"\)/);
  assert.match(read("../src/screens/HumanQuestionScreens.js"),/api.answerHuman\(/);
  const script = read("../src/api/client.js").replace('import { API_BASE_URL } from "../config";','const API_BASE_URL = "";').replaceAll("export ", "");
  const calls = [];
  const client = vm.runInNewContext(script+"\napi",{AbortController,setTimeout,clearTimeout,fetch:async (path,opts) => {
    calls.push({path,opts});
    return {ok:true,headers:{get:()=>"application/json"},json:async()=>({})};
  }});
  const keys = {reference:"fixture",tracking_code:"private-fixture"};
  await client.askGuestExpert({content:"Synthetic",language:"rw"});
  await client.trackGuestExpert(keys);
  assert.deepEqual(calls.map(c=>c.path),["/guest-human-questions","/guest-human-questions/track"]);
  assert.ok(calls.every(c=>c.opts.method==="POST" && !c.opts.headers.Authorization));
  assert.deepEqual(JSON.parse(calls[1].opts.body),keys);
});
