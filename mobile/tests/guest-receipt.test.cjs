const test = require("node:test");
const assert = require("node:assert/strict");
const { hasGuestReceipt, guestSubmitError } = require("../src/utils/guestReceipt.cjs");
test("guest success needs only a tracking code", () => {
  for (const value of [null, {}, {reference: "synthetic"}, {tracking_code: " "}]) {
    assert.equal(hasGuestReceipt(value), false);
  }
  assert.equal(hasGuestReceipt({tracking_code: "fake"}), true);
  assert.equal(hasGuestReceipt({reference: "synthetic", tracking_code: "fake"}), true);
});
test("guest feedback distinguishes rejection and uncertain delivery without echoing inputs", () => {
  for (const language of ["rw", "en"]) {
    const messages = [422, 429, 403, 408].map(status => guestSubmitError({status, message: "PRIVATE_INPUT"}, language));
    assert.equal(new Set(messages).size, 4);
    assert.ok(messages.every(message => !message.includes("PRIVATE_INPUT")));
  }
});

test("guest POST remains cancellable while reading the response body", async () => {
  const fs = require("node:fs");
  const vm = require("node:vm");
  const source = fs.readFileSync(require.resolve("../src/api/client.js"), "utf8")
    .replace('import { API_BASE_URL } from "../config";', 'const API_BASE_URL = "http://synthetic.invalid";')
    .replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};').replaceAll("export ", "");
  let trigger;
  let options;
  const sandbox = {
    AbortController,
    setTimeout(callback) { trigger = callback; return 1; },
    clearTimeout() { trigger = null; },
    async fetch(path, request) {
      options = request;
      assert.equal(path, "http://synthetic.invalid/narratives");
      return {
        ok: true,
        headers: { get: () => "application/json" },
        async json() {
          assert.equal(typeof trigger, "function");
          trigger();
          request.signal.throwIfAborted();
        },
      };
    },
  };
  const api = vm.runInNewContext(source + "\napi", sandbox);
  await assert.rejects(api.createNarrative(undefined, {content: "Synthetic claim"}), {status: 408});
  assert.equal(options.method, "POST");
  assert.equal(options.headers.Authorization, undefined);
  assert.equal(trigger, null);
});
