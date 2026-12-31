const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { actions, staffRole, approvedReply, safeSource, privateCopy } = require("../src/utils/privateFactCheck.js");

test("staff navigation and actions respect role, active status and revision state", () => {
  assert.equal(staffRole(null), null);
  assert.equal(staffRole({role:"community_member"}),null);
  assert.equal(staffRole({role:"administrator",permissions:[]}),null);
  assert.equal(staffRole({role:"chw",status:"suspended"}),null);
  assert.equal(staffRole({role:"administrator"}), null);
  for (const role of ["chw","reviewer"]) assert.equal(staffRole({role}),role);
  assert.deepEqual(actions("reviewer","draft"),[]);
  assert.deepEqual(actions("reviewer","submitted"),["approved","returned","rejected"]);
  assert.deepEqual(actions("chw","returned"),["draft","submit"]);
  assert.deepEqual(actions("administrator","submitted"),[]);
  for (const role of ["administrator","chw","reviewer"]) assert.deepEqual(actions(role,"approved"),[]);
  const read = name => fs.readFileSync(path.join(__dirname,"../src",name),"utf8");
  assert.match(read("navigation/RootNavigator.js"), /staffRole\(user\).*name="PrivateFactChecks"/);
  assert.match(read("navigation/RootNavigator.js"), /user\?\.role === "chw"\s+\? "PrivateFactChecks"/);
  assert.doesNotMatch(read("screens/AdminDashboardScreen.js"), /navigate\("PrivateFactChecks"\)/);
  assert.match(read("screens/ReviewQueueScreen.js"), /navigate\("PrivateFactChecks"\)/);
  assert.match(read("components/BottomTabBar.js"), /route: "PrivateFactChecks"/);
});

test("owner presentation only consumes approved reply and allowlisted source fields", () => {
  assert.equal(approvedReply({ response:"draft", internal_reason:"private" }),null);
  for (const url of ["javascript:void(0)","file:///tmp","https://user:pass@example.invalid","invalid"]) assert.equal(safeSource(url),null);
  const clean = {title:"Source",url:"https://example.invalid/ref"};
  assert.deepEqual(approvedReply({approved_fact_check:{response:"Reviewed",internal_reason:"internal",
    sources:[{...clean,credential:"private"},{title:"bad",url:"data:text/plain,x"}]}}),{response:"Reviewed",sources:[clean]});
  assert.deepEqual(Object.keys(privateCopy("en")).sort(),Object.keys(privateCopy("rw")).sort());
});

test("assigned expert can explicitly resolve only an eligible approval", () => {
  assert.deepEqual(actions("reviewer", "approved", true), ["resolve"]);
  for (const role of ["chw", "administrator", "community_member"]) {
    assert.deepEqual(actions(role, "approved", true), []);
  }
  assert.deepEqual(actions("reviewer", "approved", false), []);
  assert.deepEqual(approvedReply({approved_fact_check:{response:"Synthetic", sources:[], resolved:true}}),
    {response:"Synthetic", sources:[], resolved:true});
  for (const lang of ["en", "rw", "fr"]) {
    for (const key of ["resolve","resolved","resolvedCount"]) assert.ok(privateCopy(lang)[key]);
  }
  const screen = fs.readFileSync(path.join(__dirname,"../src/screens/PrivateFactChecksScreen.js"), "utf8");
  assert.match(screen, /actions\(role, page.state, page.can_resolve\)/);
  assert.match(screen, /expected_version: page.version/);
  assert.match(screen, /action !== "resolve"/);
  assert.match(screen, /row\.narrative/);
  assert.doesNotMatch(screen, /row\.reference|item\.reference/);
});
