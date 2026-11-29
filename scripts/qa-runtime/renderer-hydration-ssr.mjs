import assert from "node:assert/strict";
import path from "node:path";
import Module, { createRequire } from "node:module";
import { createApp, fulfilledChunk } from "./renderer-hydration-fixture.mjs";

const require = createRequire(import.meta.url);
const compiled = process.argv[2];
assert.ok(compiled && path.isAbsolute(compiled), "Installed Next compiled directory is required");
assert.ok(["production", "development"].includes(process.env.NODE_ENV));

// This isolated subprocess resolves SSR dependencies to the same vendored React
// used by Next's App Router. No dependency files or renderer code are modified.
const aliases = Object.fromEntries(["react", "react-dom", "scheduler"].map(name => [name, path.join(compiled, name)]));
const originalLoad = Module._load;
Module._load = function loadVendoredRenderer(request, parent, isMain) {
  return originalLoad.call(this, aliases[request] || request, parent, isMain);
};
try {
  const React = require(path.join(compiled, "react"));
  const ReactDOMServer = require(path.join(compiled, "react-dom/server.node"));
  const outputs = {};
  for (const boundary of [false, true]) {
    const lazyNode = React.lazy(() => fulfilledChunk({ default: React.createElement("section", { id: "child" }, "lazy child") }));
    const App = createApp(React, lazyNode, boundary);
    outputs[boundary ? "functionBoundary" : "directHost"] = ReactDOMServer.renderToString(React.createElement(App));
  }
  assert.equal(outputs.directHost, outputs.functionBoundary, "Control boundary must not alter SSR markup");
  process.stdout.write(JSON.stringify({ mode: process.env.NODE_ENV, rendererVersion: React.version, ...outputs }));
} finally {
  Module._load = originalLoad;
}
