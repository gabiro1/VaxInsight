const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {guestQuestionCopy,validGuestReceipt} = require("../src/utils/guestQuestion.js");
const read = p => fs.readFileSync(require.resolve(p),"utf8");

test("guest receipt requires only the code and all three interfaces explain private-code delivery", () => {
  const data = {reference:"12345678-1234-1234-1234-123456789abc",tracking_code:"x".repeat(43)};
  assert.ok(validGuestReceipt(data));
  assert.ok(validGuestReceipt({tracking_code:data.tracking_code}));
  for (const invalid of [{}, {reference:data.reference}, {...data,tracking_code:"short"}]) assert.equal(validGuestReceipt(invalid),false);
  for (const key of Object.keys(guestQuestionCopy("en"))) {
    assert.equal(new Set(["en","rw","fr"].map(l => guestQuestionCopy(l)[key])).size,3);
  }
});

test("the active guest app uses immediate AI questions instead of private expert chat", async () => {
  assert.doesNotMatch(read("../src/screens/HomeScreen.js"), /GuestExpertQuestion|guestQuestionCopy/);
  assert.match(read("../src/navigation/RootNavigator.js"), /name="TrackGuestQuestion" component=\{GuestQuestionScreen\}/);
  assert.match(read("../src/screens/AccountScreen.js"), /navigate\("TrackGuestQuestion"\)/);
  const screen = read("../src/screens/GuestQuestionScreen.js");
  assert.doesNotMatch(screen, /setReference|c\.reference|receipt\.reference/);
  assert.match(screen, /Clipboard\.setStringAsync\(code\)/);
  assert.match(screen, /setMode\("receipt"\)/);
  assert.match(screen, /setMode\("track"\)/);
  assert.match(read("../src/screens/HumanQuestionScreens.js"),/api.answerHuman\(/);
  const script = read("../src/api/client.js").replace('import { API_BASE_URL } from "../config";','const API_BASE_URL = "";').replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};').replaceAll("export ", "");
  const calls = [];
  const client = vm.runInNewContext(script+"\napi",{AbortController,setTimeout,clearTimeout,fetch:async (path,opts) => {
    calls.push({path,opts});
    return {ok:true,headers:{get:()=>"application/json"},json:async()=>({})};
  }});
  const keys = {tracking_code:"x".repeat(43)};
  await client.askGuestExpert({content:"Synthetic",language:"rw"});
  await client.trackGuestExpert(keys);
  assert.deepEqual(calls.map(c=>c.path),["/guest-human-questions","/guest-human-questions/track"]);
  assert.ok(calls.every(c=>c.opts.method==="POST" && !c.opts.headers.Authorization));
  assert.deepEqual(JSON.parse(calls[1].opts.body),keys);
});
