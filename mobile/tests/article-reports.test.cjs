const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const {reportCopy,mayReport} = require("../src/utils/articleReports.js");
const read = p => fs.readFileSync(require.resolve(p),"utf8");

test("article permissions and moderation labels match the reader and admin routes", () => {
  assert.equal(mayReport(null),false);
  assert.equal(mayReport({role:"community_member",permissions:["vaccine_content.read"]}),true);
  assert.equal(mayReport({role:"reviewer"},true),false);
  assert.equal(mayReport({role:"administrator",permissions:[]},true),false);
  assert.equal(mayReport({role:"administrator",permissions:["vaccine_content.manage"]},true),true);
  for (const key of Object.keys(reportCopy("en"))) assert.ok(["rw","en","fr"].every(l => reportCopy(l)[key]));
  assert.match(read("../src/screens/VaccineArticleDetailScreen.js"),/<ReportArticle .*article=\{item\}/);
  assert.match(read("../src/screens/AdminDashboardScreen.js"),/navigate\("ArticleReports"\)/);
  assert.match(read("../src/navigation/RootNavigator.js"),/mayReport\(user,true\).*name="ArticleReports"/);
  assert.match(read("../src/screens/ArticleReportScreens.js"),/article_version:article.version/);
});

test("article client sends authenticated versioned reports and private decisions", async () => {
  const script = read("../src/api/client.js").replace('import { API_BASE_URL } from "../config";','const API_BASE_URL = "";').replace('import { emitToastEvent } from "../utils/toastEvents";', 'const emitToastEvent = () => {};').replaceAll("export ", "");
  const calls=[];
  const api=vm.runInNewContext(script+"\napi",{AbortController,setTimeout,clearTimeout,fetch:async(path,opts)=>{
    calls.push({path,opts}); return {ok:true,headers:{get:()=>"application/json"},json:async()=>({})};
  }});
  const body={category:"misleading",note:"Fixture note",article_version:2};
  await api.reportArticle("fixture","article",body);
  await api.articleReports("fixture",12);
  await api.decideArticleReport("fixture",11,{decision:"dismissed",article_version:2});
  assert.deepEqual(calls.map(c=>c.path),["/vaccine-content/article/reports","/admin/article-reports?before=12","/admin/article-reports/11/decision"]);
  assert.deepEqual(calls.map(c=>c.opts.method),["POST","GET","POST"]);
  assert.deepEqual(JSON.parse(calls[0].opts.body),body);
  assert.deepEqual(JSON.parse(calls[2].opts.body),{decision:"dismissed",article_version:2});
  assert.ok(calls.every(c=>c.opts.headers.Authorization==="Bearer fixture"));
});
