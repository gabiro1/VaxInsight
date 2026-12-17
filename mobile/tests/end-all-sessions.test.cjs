const test = require("node:test");
const assert = require("node:assert/strict");
const { endAllSessions } = require("../src/utils/endAllSessions.js");

test("global sign-out waits for revocation before local cleanup", async () => {
  let resolve;
  const order = [];
  const pending = endAllSessions(() => new Promise(r => { resolve = r; }), () => order.push("cleanup"));
  assert.deepEqual(order, []);
  resolve();
  await pending;
  assert.deepEqual(order, ["cleanup"]);
});
test("failed global revocation leaves cleanup available for retry", async () => {
  let cleanup = false;
  await assert.rejects(endAllSessions(async () => { throw Error("offline"); }, () => { cleanup = true; }), /offline/);
  assert.equal(cleanup,false);
});
