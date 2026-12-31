const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(byte => {
    const s = parseInt(byte, 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const tokens = fs.readFileSync(require.resolve("../src/theme/tokens.js"), "utf8");
for (const mode of ["light", "dark"]) {
  test(mode + " theme supports normal text on buttons, pills and page backgrounds", () => {
    const block = tokens.split("const " + mode + "Theme = {")[1].split("};")[0];
    const palette = Object.fromEntries([...block.matchAll(/(\w+): "(#\w{6})"/g)]
      .map(([, name, hex]) => [name, luminance(hex)]));
    for (const [fg, bg] of [
      ["secondaryText", "surfaceSecondary"], ["secondaryText", "surface"],
      ["secondaryText", "elevatedSurface"], ["primaryText", "surfaceSecondary"],
      ["workspaceText", "workspaceSurface"], ["accentText", "surfaceSecondary"],
      ["primaryButtonText", "primaryAccent"], ["accentText", "background"],
      ["accentText", "accentBackground"], ["mutedText", "background"],
      ["success", "successBackground"], ["warning", "warningBackground"],
      ["error", "errorBackground"], ["statusText", "error"], ["statusText", "success"],
    ]) {
      const a = palette[fg], b = palette[bg];
      const ratio = (Math.max(a,b) + 0.05) / (Math.min(a,b) + 0.05);
      assert.ok(ratio >= 4.5, fg + " on " + bg + " measured " + ratio);
    }
  });
}
