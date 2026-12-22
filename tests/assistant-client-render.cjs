// Render a synthetic route response through both clients, without starting a server.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const {createRequire} = require("node:module");
const web = createRequire(require.resolve("../frontend/package.json"));
const mobile = createRequire(require.resolve("../mobile/package.json"));
const React = web("react");
const render = web("react-dom/server").renderToStaticMarkup;
function component(filename) {
  const source = fs.readFileSync(filename,"utf8");
  const code = mobile("@babel/core").transformSync(source,{babelrc:false,configFile:false,
    plugins:[[mobile("@babel/plugin-transform-react-jsx"),{runtime:"automatic"}],mobile("@babel/plugin-transform-modules-commonjs")]}).code;
  const exports = {};
  vm.runInNewContext(code,{exports,require(name) {
    if (name.startsWith(".")) return component(path.resolve(path.dirname(filename), name+".js"));
    if (name === "react-native") return {View:"div",Text:({accessibilityRole,children})=>React.createElement(accessibilityRole==="header"?"h3":"p",null,children)};
    if (["react","react/jsx-runtime"].includes(name)) return web(name);
    throw Error("Unexpected dependency "+name);
  }});
  return exports;
}
const answer = JSON.parse(fs.readFileSync(0,"utf8")).latest_analysis.answer;
const headings = answer.includes("### Detailed Explanation") ?
  ["Direct Answer","Detailed Explanation","Scientific Background","Benefits","Possible Side Effects","Safety and Precautions"] :
  ["Direct Answer","Explanation","What You Should Do","Important Considerations"];
let webHtml;
for (const [file,key] of [["frontend/components/pages/AssistantAnswer.js","AssistantAnswer"],["mobile/src/screens/AssistantSections.js","AssistantSections"]]) {
  const html = render(React.createElement(component(path.resolve(file))[key],{answer}));
  assert.deepEqual([...html.matchAll(/<h3>(.*?)<\/h3>/g)].map(match=>match[1]), headings);
  assert.ok(!html.includes("###"));
  assert.ok(!html.includes("Fixture org") && !html.includes("https://"));
  if (key==="AssistantAnswer") webHtml=html;
}
if (process.argv.includes("--html")) process.stdout.write(webHtml);
