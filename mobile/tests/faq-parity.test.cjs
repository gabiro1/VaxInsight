const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const read=p=>fs.readFileSync(require.resolve(p),"utf8");
for(const [surface,file] of [["mobile","../src/api/client.js"],["web","../../frontend/lib/api.js"]]){
  test(surface+" FAQ clients preserve locale and exact editorial version",async()=>{
    let source=read(file);
    source=source.replace(/^import .*API_BASE_URL.*$/m,'const API_BASE_URL = "";').replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};').replaceAll("export ","");
    const calls=[];
    const api=vm.runInNewContext(source+"\napi",{process:{env:{}},AbortController,setTimeout,clearTimeout,fetch:async(path,opts)=>{
      calls.push({path,opts});return {ok:true,headers:{get:()=>"application/json"},json:async()=>[]};}});
    await api.faqList("fr");
    await api.faqSave("fixture","id",{version:2,locale:"fr"});
    await api.faqDecision("fixture","id",2,"approve");
    await api.faqDecision("fixture","id",2,"publish");
    assert.ok(calls[0].path.endsWith("/faqs?locale=fr"));
    assert.ok(calls[2].path.endsWith("/review/faqs/id/approve"));
    assert.ok(calls[3].path.endsWith("/admin/faqs/id/publish"));
    assert.deepEqual(JSON.parse(calls[3].opts.body),{version:2});
    assert.equal(calls[1].opts.method,"PUT");
  });
}
test("Help preserves bundled fallback and editorial desks are reachable",()=>{
  const help=read("../src/screens/HelpSupportScreen.js");
  assert.match(help,/<FaqPanel/);assert.match(help,/<FaqItem/);
  assert.match(read("../src/screens/AdminDashboardScreen.js"),/navigate\("ManageFaqs"\)/);
  assert.match(read("../src/screens/ReviewQueueScreen.js"), /navigate\("ReviewFaqs"\)/);
  assert.match(read("../src/navigation/RootNavigator.js"), /role === "reviewer" && <Stack.Screen name="ReviewFaqs"/);
  assert.doesNotMatch(read("../src/components/BottomTabBar.js"),/route: "ReviewFaqs"/);
  for(const [file,scope] of [["PublicPages","<FaqSection />"],["AdminPages",'scope="admin"'],["WorkflowPages",'scope="review"']])
    assert.ok(read("../../frontend/components/pages/"+file+".js").includes(scope));
});
