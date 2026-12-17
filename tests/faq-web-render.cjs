// Render the real client component with synthetic sessions and no outbound calls.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {createRequire} = require("node:module");
const web = createRequire(require.resolve("../frontend/package.json"));
const mobile = createRequire(require.resolve("../mobile/package.json"));
const react = web("react");
const render = web("react-dom/server").renderToStaticMarkup;
const source = fs.readFileSync(require.resolve("../frontend/components/pages/FaqSection.js"),"utf8");
const compiled = mobile("@babel/core").transformSync(source,{
  babelrc:false,configFile:false,plugins:[[mobile("@babel/plugin-transform-react-jsx"),{runtime:"automatic"}],
    mobile("@babel/plugin-transform-modules-commonjs")]
}).code;
function page(scope,role) {
  const exports = {};
  vm.runInNewContext(compiled,{exports,require(name) {
    if(name==="../auth/AuthProvider") return {useAuth:()=>({user:role?{role}:null,token:role?"fixture":null})};
    if(name==="../../lib/api")return {api:{}};
    if(name==="react" || name==="react/jsx-runtime")return web(name);
    throw Error("Unexpected import");
  }});
  return render(react.createElement(exports.FaqSection,{scope}));
}
test("rendered public Help offers three locales and no editorial actions",()=>{
  const html=page("public",null);
  for(const language of ["English","Kinyarwanda","FranÃ§ais"]) assert.ok(html.includes(language));
  assert.ok(!html.includes("New FAQ draft"));
});
test("rendered editorial sections follow the signed-in role",()=>{
  assert.equal(page("admin","reviewer"),"");
  assert.equal(page("review","community_member"),"");
  assert.match(page("admin","administrator"),/New FAQ draft/);
  assert.match(page("review","reviewer"),/Health FAQ review/);
});
