/** Read the current owning modules through the existing offline ontology builder. */
import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";

export function currentSourceInventory() {
  const directory = mkdtempSync(path.join(tmpdir(), "nx-source-ontology-"));
  try {
    const output = path.join(directory, "inventory.json");
    execFileSync(process.execPath, ["scripts/seo/inventory.mjs", output], {stdio: "pipe"});
    return JSON.parse(readFileSync(output, "utf8"));
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
}
