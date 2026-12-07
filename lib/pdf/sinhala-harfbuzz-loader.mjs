import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Exactly the HarfBuzz distribution independently qualified on the Sinhala
// corpus. Do not change the frozen astrology dependency manifest or download
// code during request processing. Only the registered local runtime is used.
const relativeRoot = "vendor/harfbuzzjs-1.6.4";
const pins = Object.freeze({
  "package.json": "92200c5035787f530332dcf547b22fceace4d18ee9253995f213d49c09143cb4",
  "dist/index.mjs": "16016989059a6600a1b82b42f61b494c776db02dec49bf645af65b8a5e599bf9",
  "dist/harfbuzz.js": "28392846ce6accb53e34bdce197b8aa00721e84846ff4b2c0ccfad5137a0e699",
  "dist/harfbuzz.wasm": "6eeed8e1bc9ad7773038e48ff8f9e07e0ad228572c594b45e5357e9c2f7a0b2e",
});
let pending;
async function verifiedRuntime() {
  const root = path.join(process.cwd(), relativeRoot);
  for (const [name, digest] of Object.entries(pins)) {
    const actual = createHash("sha256").update(await readFile(path.join(root, name))).digest("hex");
    if (actual !== digest) throw new Error("SINHALA_RUNTIME_INTEGRITY_MISMATCH: " + name);
  }
  // Both bundlers preserve the native file-URL import; explicit Next output
  // tracing ships the local JS/WASM files for the serverless/standalone routes.
  return import(/* webpackIgnore: true */ pathToFileURL(path.join(root, "dist/index.mjs")).href);
}
export const loadHarfBuzz = () => pending ??= verifiedRuntime();
