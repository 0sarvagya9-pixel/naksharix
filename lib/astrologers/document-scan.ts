import "server-only";
import { spawn } from "node:child_process";
import { env } from "@/lib/env";
import { PROVIDER_DOCUMENT_MAX_BYTES } from "@/lib/astrologers/private-document";

export type ProviderScanVerdict = "clean" | "infected" | "unavailable";
export const providerDocumentIntakeEnabled = () => env.PROVIDER_DOCUMENT_INTAKE_ENABLED === "true";
let activeScans = 0;

/** Scan exact uploaded bytes locally; never send certificates to a third party.
 * Production uses installed ClamAV definitions with a freshness requirement.
 * The test-only signature override is explicit and is never passed by a route.
 * Missing binary/definitions, stale signatures, timeout, or errors fail closed.
 */
export async function runClamScan(bytes: Uint8Array, fixtureDatabase?: string): Promise<ProviderScanVerdict> {
  if (!bytes.byteLength || bytes.byteLength > PROVIDER_DOCUMENT_MAX_BYTES || activeScans >= 1)
    return "unavailable";
  activeScans++;
  try {
    return await new Promise<ProviderScanVerdict>(resolve => {
      const args = ["--no-summary", "--infected", "--alert-exceeds-max=yes", "--alert-encrypted=yes",
        ...(fixtureDatabase ? ["--database=" + fixtureDatabase] : ["--fail-if-cvd-older-than=7"]), "-"];
      let done = false;
      const finish = (verdict: ProviderScanVerdict) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(verdict);
      };
      const child = spawn("clamscan", args, {
        stdio: ["pipe", "ignore", "ignore"],
        env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH || "/usr/bin:/bin", LANG: "C" },
        windowsHide: true
      });
      const timer = setTimeout(() => { child.kill("SIGKILL"); finish("unavailable"); }, 20000);
      child.once("error", () => finish("unavailable"));
      child.once("close", (code, signal) => finish(signal ? "unavailable" : code === 0 ? "clean" : code === 1 ? "infected" : "unavailable"));
      // Broken pipes cannot be used to acknowledge a clean scan.
      child.stdin.on("error", () => { child.kill("SIGKILL"); finish("unavailable"); });
      child.stdin.end(Buffer.from(bytes));
    });
  } catch { return "unavailable"; }
  finally { activeScans--; }
}
export async function scanProviderPdf(bytes: Uint8Array): Promise<ProviderScanVerdict> {
  if (!providerDocumentIntakeEnabled()) return "unavailable";
  return runClamScan(bytes);
}
