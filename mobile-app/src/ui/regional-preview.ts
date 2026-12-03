import type { AppLocale } from "./language-sync";

const codePattern = /^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/;
const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function regionalPreviewRequest(development: boolean, code?: string, origin?: string) {
  if (!development || !code || !codePattern.test(code) || ["en", "hi", "tcy", "kfa", "grt", "trp"].includes(code)) return;
  try {
    const url = new URL(origin || "http://127.0.0.1:3000");
    if (!localHosts.has(url.hostname) || !["http:", "https:"].includes(url.protocol)
        || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return;
    return { code, url: url.origin + "/api/mobile/localization-preview?locale=" + encodeURIComponent(code) };
  } catch { return; }
}

export type RegionalPreview = {
  locale: string; nativeName: string; direction: "ltr" | "rtl"; entries: ReadonlyMap<string, string>;
};

export async function loadRegionalPreview(request: { code: string; url: string }, signal: AbortSignal,
                                         known: ReadonlyMap<string, unknown>): Promise<RegionalPreview | undefined> {
  const response = await fetch(request.url, {
    method: "GET", headers: { Accept: "application/json" }, credentials: "omit", redirect: "error",
    referrerPolicy: "no-referrer", cache: "no-store", signal
  });
  if (!response.ok) return;
  const data = await response.json();
  if (!data || data.locale !== request.code || (data.direction !== "ltr" && data.direction !== "rtl")
      || typeof data.nativeName !== "string" || !data.nativeName.trim() || data.nativeName.length > 100
      || !data.entries || typeof data.entries !== "object" ||
      Array.isArray(data.entries) || Object.keys(data.entries).length > known.size) return;
  const entries = new Map<string, string>();
  for (const [english, text] of Object.entries(data.entries)) {
    if (known.has(english) && typeof text === "string" && text.trim() && text.length <= 2048) entries.set(english, text);
  }
  if (entries.size) return { locale: request.code, nativeName: data.nativeName, direction: data.direction, entries };
}

export function mobileLanguageDisplay(locale: AppLocale, active: RegionalPreview | undefined,
                                      strings: ReadonlyMap<string, readonly [string, string, string]>) {
  const index = locale === "hi" ? 1 : locale === "hinglish" ? 2 : 0;
  const formatLocale = active
    ? Intl.DateTimeFormat.supportedLocalesOf([active.locale])[0] ?? "en-IN"
    : locale === "hi" ? "hi-IN" : "en-IN";
  return {
    selectedLanguage: active?.locale ?? locale,
    direction: active?.direction ?? "ltr",
    formatLocale,
    text: (english: string) => active ? active.entries.get(english) ?? english : strings.get(english)?.[index] ?? english
  };
}
