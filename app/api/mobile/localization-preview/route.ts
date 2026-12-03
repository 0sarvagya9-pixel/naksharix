import { createHash } from "node:crypto";
import { existingLocale, findLanguage, isDeferredLanguage } from "@/lib/global-languages.mjs";
import { privatePreviewRows } from "@/lib/localization/private-preview";
import { accountExplore } from "@/mobile-app/src/ui/account-explore-copy";
import { mobileWords } from "@/mobile-app/src/ui/mobile-copy";

export const dynamic = "force-dynamic";

const sources = new Map<string, string>();
for (const [key, [english]] of Object.entries(mobileWords)) sources.set("mobile.shell." + key, english);
for (const english of Object.keys(accountExplore)) {
  const hash = createHash("sha256").update(english).digest("hex");
  sources.set("mobile.accountExplore." + hash, english);
}

function localOrigin(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      && !url.username && !url.password && url.origin === value;
  } catch { return false; }
}

export function GET(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Origin", "X-Robots-Tag": "noindex" });
  const unavailable = () => new Response(null, { status: 404, headers });
  const host = request.headers.get("host");
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL || process.env.VERCEL_ENV ||
      !localOrigin(url.origin) || (host && !localOrigin(url.protocol + "//" + host)) ||
      (origin !== null && !localOrigin(origin))) return unavailable();
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  const params = [...url.searchParams.entries()];
  if (params.length !== 1 || params[0][0] !== "locale") return unavailable();
  const code = params[0][1];
  const language = findLanguage(code);
  if (!/^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/.test(code) || !language || language.code !== code ||
      existingLocale(code) || isDeferredLanguage(code)) return unavailable();
  const rows = privatePreviewRows(code);
  if (!rows) return unavailable();

  // Mobile resolves visible strings by their English text. A conflicting pair
  // cannot safely identify one field, so the app uses its English fallback.
  const translations = new Map<string, string | null>();
  for (const [id, english] of sources) {
    const row = rows[id];
    if (!row || row[0] !== english || row[1].length > 2048) continue;
    const previous = translations.get(english);
    translations.set(english, previous === undefined || previous === row[1] ? row[1] : null);
  }
  const entries = Object.fromEntries([...translations].filter(([, value]) => value !== null));
  return Response.json({ locale: code, nativeName: language.nativeName, direction: language.direction, entries }, { headers });
}
