const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = path => fs.readFileSync(require.resolve(path), "utf8");

test("receipt and assigned review detail reach the private conversation", () => {
  assert.match(read("../src/screens/NarrativeComposerScreen.js"), /trackingCode: submittedNarrative.tracking_code/);
  assert.match(read("../src/screens/TrackNarrativeScreen.js"), /!narrativeId && tracking.is_guest && tracking.followup_available && <GuestCaseConversation/);
  assert.match(read("../src/screens/ReviewQueueScreen.js"), /navigate\("ReviewDetail", \{ assignmentId: assignment.id/);
  assert.match(read("../src/screens/ReviewDetailScreen.js"), /assignment.reviewer_id === user.id.*assignment.narrative.followup_available/);
});

test("the actual client sends manual receipt credentials only in POST bodies", async () => {
  const script = read("../src/api/client.js").replace('import { API_BASE_URL } from "../config";','const API_BASE_URL = "";').replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};').replaceAll("export ", "");
  const calls = [];
  const sandbox = {setTimeout,clearTimeout,AbortController,fetch:async (path, options) => {
    calls.push({path,options});
    return {ok:true,headers:{get:()=>"application/json"},json:async()=>({messages:[]})};
  }};
  const api = vm.runInNewContext(script+"\napi",sandbox);
  const credentials = {reference:"SYNTHETIC-CASE",tracking_code:"fixture-only"};
  const addition = {expected_sequence:0,narrative_version:1,message:"Synthetic"};
  await api.guestCase(credentials,null);
  await api.guestCase(credentials,addition);
  await api.staffGuestCase("fixture","assignment",addition);
  assert.deepEqual(calls.map(c=>c.path),["/guest-follow-up/read","/guest-follow-up/message","/assignments/assignment/guest-follow-up/approve"]);
  assert.deepEqual(JSON.parse(calls[0].options.body),credentials);
  assert.deepEqual(JSON.parse(calls[1].options.body),{...credentials,...addition});
  assert.deepEqual(JSON.parse(calls[2].options.body),addition);
  assert.ok(calls.every(c=>c.options.method==="POST"));
});
