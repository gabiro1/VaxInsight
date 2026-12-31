const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");
const read = name => fs.readFileSync(require.resolve("../src/" + name), "utf8");

test("device management is authenticated and sends only the selected family in the URL", async () => {
  const calls = [];
  const source = read("api/client.js").replace('import { API_BASE_URL } from "../config";', 'const API_BASE_URL = "";').replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};').replaceAll("export ", "");
  const api = vm.runInNewContext(source + "\napi", {
    setTimeout, clearTimeout, AbortController,
    fetch: async (path, options) => {
      calls.push([path, options]);
      return { ok: true, headers: { get: () => "application/json" }, json: async () => [] };
    },
  });
  await api.listSessions("access");
  await api.revokeSession("access", "one/two");
  await api.logoutAll("access");
  assert.deepEqual(calls.map(([path, opts]) => [path, opts.method]), [
    ["/auth/sessions", "GET"], ["/auth/sessions/one%2Ftwo", "DELETE"], ["/auth/logout-all", "POST"],
  ]);
  for (const [, opts] of calls) {
    assert.equal(opts.headers.Authorization, "Bearer access");
    assert.equal(opts.body, undefined);
  }
  const nav = read("navigation/RootNavigator.js");
  assert.equal(nav.match(/name="DeviceManagement"/g).length, 1);
  assert.ok(nav.indexOf('name="DeviceManagement"') < nav.indexOf('name="Welcome"'));
});

test("More has a close control and a separate full-screen dismissal target inside its modal", () => {
  const modal = read("components/RadialMoreMenu.js").split("<Modal")[1];
  assert.match(modal, /onPress=\{onRequestClose\} style=\{StyleSheet.absoluteFill\}/);
  assert.match(modal, /accessibilityLabel=\{t.close .*t.moreNavLabel\}[\s\S]*?onPress=\{onRequestClose\}/);
  assert.doesNotMatch(modal, /absoluteFillObject/);
});
