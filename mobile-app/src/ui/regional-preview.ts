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

export async function loadRegionalPreview(request: { code: string; url: string }, signal: AbortSignal,
                                         known: ReadonlyMap<string, unknown>): Promise<Map<string, string>> {
  const response = await fetch(request.url, {
    method: "GET", headers: { Accept: "application/json" }, credentials: "omit", redirect: "error",
    referrerPolicy: "no-referrer", cache: "no-store", signal
  });
  if (!response.ok) return new Map();
  const data = await response.json();
  if (!data || data.locale !== request.code || !data.entries || typeof data.entries !== "object" ||
      Array.isArray(data.entries) || Object.keys(data.entries).length > known.size) return new Map();
  const entries = new Map<string, string>();
  for (const [english, text] of Object.entries(data.entries)) {
    if (known.has(english) && typeof text === "string" && text.trim() && text.length <= 2048) entries.set(english, text);
  }
  return entries;
}
