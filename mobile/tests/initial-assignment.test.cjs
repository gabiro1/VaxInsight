const test = require("node:test");
const assert = require("node:assert/strict");
const { submitInitialAssignment } = require("../src/utils/initialAssignment.js");

test("only the selected narrative and reviewer are submitted once while pending", async () => {
  const lock = {current:false};
  const calls = [];
  let done;
  const api = {createAssignment: (...args) => {calls.push(args);return new Promise(resolve => {done=resolve;});}};
  const send = () => submitInitialAssignment(lock, fn => fn("synthetic"), api, {id:"n",label:"ref"}, {id:"r",label:"name"});
  const pending = send();
  assert.equal(await send(),false);
  assert.deepEqual(calls,[["synthetic","n",{reviewer_id:"r"}]]);
  done();
  assert.equal(await pending,true);
});
test("stale assignment propagates for reselection and releases the lock", async () => {
  const lock = {current:false};
  const error = Object.assign(new Error("stale"),{status:409});
  await assert.rejects(submitInitialAssignment(lock,fn=>fn("dummy"),{createAssignment:async()=>{throw error;}},{id:"n"},{id:"r"}),e=>e===error);
  assert.equal(lock.current,false);
  assert.equal(await submitInitialAssignment(lock,()=>assert.fail(),{},null,null),false);
});
