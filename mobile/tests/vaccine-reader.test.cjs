const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const babel = require("@babel/core");

const source = fs.readFileSync(require.resolve("../src/screens/VaccineReader.js"), "utf8");
const code = babel.transformSync(source + "\nexport { Document };", {
  configFile: false, babelrc: false,
  plugins: [[require("@babel/plugin-transform-react-jsx"), { runtime: "automatic" }],
            require("@babel/plugin-transform-modules-commonjs")],
}).code;

// Render a React element tree with native host components replaced by named nodes.
for (const mode of ["light", "dark"]) {
  test("long-form reader navigation, diagrams and progress in " + mode, () => {
    const state = [];
    const refs = [];
    const colors = { primaryText: mode === "dark" ? "#fff" : "#111", accentText: "#D9541E" };
    const mocks = {
      react: {
        useEffect() {},
        useState(value) { const i = state.push(value)-1; return [value, v => state[i] = v]; },
        useRef(current) { const ref = {current}; refs.push(ref); return ref; },
      },
      "react/jsx-runtime": require("react/jsx-runtime"),
      "../context/ThemeContext": { useTheme: () => ({colors}) },
      "../context/LanguageContext": { useLanguage: () => ({t:{}}) },
      "../theme/tokens": {layout:{gutter:20}},
    };
    const exports = {};
    vm.runInNewContext(code, {exports, require: name => mocks[name] ||
      new Proxy({}, {get: (_, key) => key === "__esModule" ? true : String(key)})});
    const draft = require("../../backend/app/articles/bcg.json");
    const article = {...draft, ...draft.body, published_at:"2026-12-30", updated_at:"2026-12-30"};
    article.sections = article.sections.map(s => ({table:[], faq:[], paths:["a","b","c"], ...s}));
    const nodes = [];
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node?.props) return;
      nodes.push(node);
      visit(node.props.children);
    }
    visit(exports.Document({article, list:[]}));
    const find = type => nodes.filter(n => n.type === type);
    const questions = article.sections.at(-1).faq;
    assert.equal(questions.length, 10);
    assert.deepEqual(find("Disclosure").map(node => node.props.title), questions.map(([title]) => title));
    assert.equal(find("View").filter(n => n.props.accessibilityRole === "image").length, 4);
    assert.equal(find("ScrollView").filter(n => n.props.horizontal).length, 1);
    const scroll = find("ScrollView").find(n => n.props.onScroll);
    scroll.props.onScroll({nativeEvent:{contentOffset:{y:450},contentSize:{height:1000},layoutMeasurement:{height:100}}});
    assert.equal(state[0], 50);
    const section = nodes.find(n => n.key === "schedule" && n.props.onLayout);
    section.props.onLayout({nativeEvent:{layout:{y:730}}});
    let target;
    refs[0].current = {scrollTo: options => { target = options.y; }};
    find("Pressable").find(n => n.key?.startsWith("06 ")).props.onPress();
    assert.equal(target, 730);
    assert.ok(find("AppText").some(n => n.props.selectable && n.props.style.color === colors.primaryText));
  });
}
