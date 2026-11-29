import net from "node:net";

/**
 * Test-only connection to the isolated Firefox started by our browser runner.
 * Firefox's native textZoom setter changes text metrics without page zoom or
 * CSS injection. Never attach this privileged connection to a user's browser.
 * Protocol reference: https://firefox-source-docs.mozilla.org/testing/marionette/Protocol.html
 */
export async function connectNativeFirefoxZoom(port = 2828) {
  const socket = net.createConnection({ host: "127.0.0.1", port });
  let buffer = Buffer.alloc(0);
  let id = 0;
  const pending = new Map();
  let resolveHello, rejectHello;
  const hello = new Promise((resolve, reject) => { resolveHello = resolve; rejectHello = reject; });
  const helloTimer = setTimeout(() => rejectHello(Error("Isolated Firefox Marionette handshake timed out")), 10_000);
  const fail = (error) => {
    rejectHello(error);
    for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(error); }
    pending.clear();
  };
  socket.on("error", fail);
  socket.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const separator = buffer.indexOf(58);
      if (separator < 0) return;
      const length = Number(buffer.subarray(0, separator).toString());
      if (buffer.length < separator + 1 + length) return;
      const packet = JSON.parse(buffer.subarray(separator + 1, separator + 1 + length).toString());
      buffer = buffer.subarray(separator + 1 + length);
      if (!Array.isArray(packet)) { clearTimeout(helloTimer); resolveHello(packet); continue; }
      const entry = pending.get(packet[1]);
      if (!entry) continue;
      pending.delete(packet[1]);
      clearTimeout(entry.timer);
      if (packet[2]) entry.reject(Error(JSON.stringify(packet[2])));
      else entry.resolve(packet[3]);
    }
  });
  const call = (name, params = {}) => new Promise((resolve, reject) => {
    const key = ++id;
    const timer = setTimeout(() => { pending.delete(key); reject(Error(`${name} timed out`)); }, 15_000);
    pending.set(key, { resolve, reject, timer });
    const payload = JSON.stringify([0, key, name, params]);
    socket.write(`${Buffer.byteLength(payload)}:${payload}`);
  });
  try {
    await hello;
    await call("WebDriver:NewSession");
    await call("Marionette:SetContext", { value: "chrome" });
  } catch (error) {
    clearTimeout(helloTimer);
    socket.destroy();
    throw error;
  }
  return {
    async setTextZoom(value) {
      if (!Number.isFinite(value) || value < 1 || value > 3) throw Error("Unexpected test zoom");
      const result = await call("WebDriver:ExecuteScript", {
        script: `const values = []; for (const window of Services.wm.getEnumerator("navigator:browser")) {
          for (const browser of window.gBrowser.browsers) {
            browser.textZoom = arguments[0];
            values.push({ url: browser.currentURI.spec, textZoom: browser.textZoom, fullZoom: browser.fullZoom });
          }
        } return values;`,
        args: [value], sandbox: "system", newSandbox: true,
      });
      return result.value;
    },
    close() { socket.end(); },
  };
}
