// A lazy child model can suspend while React is reconciling its host parent.
// Flight can supply this shape; rendering <Lazy /> would test a different fiber.
export function createApp(React, lazyNode, boundary, trace, onCommit) {
  const element = React.createElement;
  function Before() {
    trace?.("before");
    return element("p", { id: "before" }, "before");
  }
  function After() {
    trace?.("after");
    return element("p", { id: "after" }, "after");
  }
  function ChildBoundary({ children }) {
    trace?.("function-boundary");
    return children;
  }
  return function App() {
    trace?.("app");
    React.useEffect(() => { onCommit?.(); }, []);
    return element("div", { id: "outer" },
      element(Before),
      element("div", { id: "target" }, boundary ? element(ChildBoundary, null, lazyNode) : lazyNode),
      element(After));
  };
}

export function fulfilledChunk(value) {
  return { status: "fulfilled", value, then(resolve) { resolve(value); } };
}

export function pendingChunk(value, timing, trace) {
  let listeners = [];
  const chunk = {
    status: "pending",
    value: undefined,
    then(resolve) {
      if (chunk.status === "fulfilled") resolve(chunk.value);
      else listeners.push(resolve);
    }
  };
  const fulfill = () => {
    chunk.status = "fulfilled";
    chunk.value = value;
    trace("chunk-fulfilled");
    const saved = listeners;
    listeners = [];
    for (const resolve of saved) resolve(value);
  };
  if (timing === "late") setTimeout(fulfill, 50);
  else queueMicrotask(fulfill);
  return chunk;
}
