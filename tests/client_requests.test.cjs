const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

for (const file of ["frontend/lib/api.js", "mobile/src/api/client.js"]) {
  test(file + " isolates accounts, shares reads, and retries after failure", async () => {
    let calls = 0;
    let fail = false;
    const urls = [];
    const fetch = async (url) => {
      urls.push(url);
      calls++;
      if (fail) throw new Error("offline");
      return new Response("[]", { headers: { "Content-Type": "application/json" } });
    };
    const source = fs.readFileSync(path.resolve(__dirname, "..", file), "utf8")
      .replace('import { API_BASE_URL } from "../config";', 'const API_BASE_URL = "";')
      .replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};')
      .replace(/^export /gm, "");
    const api = vm.runInNewContext(source + "\napi;", {
      process: { env: {} }, fetch, setTimeout, clearTimeout, AbortController,
    });
    await Promise.all([api.listQuestions("a"), api.listQuestions("a"), api.listQuestions("b")]);
    assert.equal(calls, 2);
    fail = true;
    await assert.rejects(api.listQuestions("a"));
    fail = false;
    await api.listQuestions("a");
    assert.equal(calls, 4);
    await Promise.all([api.createQuestion("a", {}), api.createQuestion("a", {})]);
    assert.equal(calls, 6);
    await api.listArticles("rw");
    await api.getArticle("bcg", "fr");
    assert.ok(urls.at(-2).endsWith("/vaxinfo/articles?language=rw"));
    assert.ok(urls.at(-1).endsWith("/vaxinfo/articles/bcg?language=fr"));
  });
}
