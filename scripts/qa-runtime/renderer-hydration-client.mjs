import React from "react";
import { hydrateRoot } from "react-dom/client";
import { createApp, pendingChunk } from "./renderer-hydration-fixture.mjs";

const config = window.fixtureConfig;
const probe = window.rendererProbe = {
  rendererVersion: React.version,
  config,
  events: [],
  recoverableErrors: [],
  committed: false
};
const trace = name => probe.events.push({ name, at: performance.now() });
const lazyNode = React.lazy(() => {
  trace("lazy-child-model-read");
  return pendingChunk({ default: React.createElement("section", { id: "child" }, "lazy child") }, config.timing, trace);
});
const App = createApp(React, lazyNode, config.boundary, trace, () => {
  probe.committed = true;
  trace("committed");
});
const container = document.getElementById("container");
const hydrate = () => hydrateRoot(container, React.createElement(App), {
  onRecoverableError(error, info) {
    probe.recoverableErrors.push({
      message: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
      at: performance.now()
    });
  }
});
trace("hydrate-requested");
if (config.transition) React.startTransition(hydrate);
else hydrate();

window.rendererSnapshot = () => ({
  ...probe,
  targetIdentityPreserved: document.getElementById("target") === window.serverNodes.target,
  childIdentityPreserved: document.getElementById("child") === window.serverNodes.child,
  outerIdentityPreserved: document.getElementById("outer") === window.serverNodes.outer,
  initialHTML: window.initialSSRHTML,
  finalHTML: container.innerHTML
});
