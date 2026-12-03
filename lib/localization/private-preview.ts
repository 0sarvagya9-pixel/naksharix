import "server-only";
import { readFileSync, statSync } from "node:fs";
import { isAbsolute, join } from "node:path";

type DisplayRows = Record<string, readonly [string, string]>;
const cache = new Map<string, {modified: number; size: number; rows: DisplayRows}>();

// An unconfigured or hosted process cannot read a private reviewer snapshot.
export function privatePreviewRows(code: string): DisplayRows | undefined {
  const directory = process.env.NAKSHARIX_PRIVATE_LOCALIZATION_PREVIEW_DIR;
  const corpus = process.env.NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256;
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL || process.env.VERCEL_ENV ||
      !directory || !isAbsolute(directory) || !corpus || !/^[a-f0-9]{64}$/.test(corpus) ||
      !/^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/.test(code)) return;
  const file = join(directory, code + ".json");
  const key = corpus + ":" + file;
  try {
    const stat = statSync(file);
    if (!stat.isFile() || stat.size > 1_000_000) return;
    const cached = cache.get(key);
    if (cached?.modified === stat.mtimeMs && cached.size === stat.size) return cached.rows;
    const pack = JSON.parse(readFileSync(file, "utf8"));
    if (pack.schemaVersion !== 1 || pack.locale !== code || pack.corpusSha256 !== corpus ||
        pack.releaseAuthorized !== false || pack.status !== "LOCAL_UNREVIEWED_DISPLAY" ||
        !pack.entries || typeof pack.entries !== "object" || Array.isArray(pack.entries)) return;
    const rows: DisplayRows = Object.create(null);
    for (const [id, pair] of Object.entries(pack.entries)) {
      if (!/^(?:(?:public|dictionary|report\.delivery|email\.reportDelivery|mobile\.(?:shell|accountExplore)|package\.(?:customer|item|description))\.[A-Za-z0-9_-]+|ai\.chatStatus\.(?:consentRequired|invalid|limited|unavailable|unconfirmed|consentAccepted|consentNeeded))$/.test(id) ||
          !Array.isArray(pair) || pair.length !== 2 || !pair.every(v => typeof v === "string" && v.trim())) return;
      rows[id] = [pair[0], pair[1]];
    }
    cache.set(key, { modified: stat.mtimeMs, size: stat.size, rows });
    return rows;
  } catch {
    return;
  }
}
