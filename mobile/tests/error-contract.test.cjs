const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const mobileRoot = path.resolve(__dirname, "..");

function loadExportedFunction(relativePath, functionName) {
  const source = fs
    .readFileSync(path.join(mobileRoot, relativePath), "utf8")
    .replaceAll("export ", "");
  return new Function(`${source}; return ${functionName};`)();
}

const getErrorMessage = loadExportedFunction(
  "src/utils/errors.js",
  "getErrorMessage",
);
const getPublicContentErrorMessage = loadExportedFunction(
  "src/utils/errors.js",
  "getPublicContentErrorMessage",
);

const normalizeDetailSource = fs.readFileSync(
  path.join(mobileRoot, "src/api/client.js"),
  "utf8",
);
const normalizeDetail = new Function(
  `${normalizeDetailSource.match(/function normalizeDetail[\s\S]*?\n}\n/)[0]}; return normalizeDetail;`,
)();

const translations = {
  genericError: "GENERIC",
  serviceUnavailable: "UNAVAILABLE",
};

test("API errors preserve the exact backend message for every HTTP status", () => {
  const backendMessage = "The email verification code is invalid or expired";

  for (const status of [400, 401, 403, 404, 408, 409, 422, 429, 500, 503]) {
    const displayed = getErrorMessage({ status, message: backendMessage }, translations);
    assert.match(displayed, new RegExp(`HTTP ${status}: ${backendMessage}`));
    assert.match(displayed, /Explanation:/);
  }
});

test("structured backend validation details are preserved exactly", () => {
  const detail = [{
    type: "string_too_short",
    loc: ["body", "password"],
    msg: "String should have at least 8 characters",
  }];

  assert.equal(normalizeDetail(detail), JSON.stringify(detail));
});

test("local errors still return their own exact message", () => {
  assert.equal(
    getErrorMessage(new TypeError("Network request failed"), translations),
    "type TypeError: Network request failed — Explanation: The app could not complete the network connection.",
  );
  assert.equal(
    getErrorMessage({ message: "Request timed out", status: 408 }, translations),
    "HTTP 408: Request timed out — Explanation: The request took too long and was stopped before a response completed.",
  );
});

test("API transport errors preserve the raw cause and explain physical-device setup", () => {
  const displayed = getErrorMessage(
    {
      status: 0,
      code: "NETWORK_ERROR",
      message:
        "Cannot reach the VaxInfo API at http://192.168.0.141:8000/api/v1: Fetch failed: java.net.ConnectException",
    },
    translations,
  );

  assert.match(displayed, /java\.net\.ConnectException/);
  assert.match(displayed, /--host 0\.0\.0\.0/);
  assert.match(displayed, /current LAN IP/);
});

test("public content reports unavailable services without exposing a generic failure", () => {
  assert.equal(
    getPublicContentErrorMessage({ status: 503, message: "Request failed" }, translations),
    "UNAVAILABLE",
  );
  assert.equal(
    getPublicContentErrorMessage(new TypeError("Network request failed"), translations),
    "UNAVAILABLE",
  );
});
