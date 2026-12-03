import "server-only";
import { privatePreviewRows } from "./private-preview";
import { cookies } from "next/headers";
import { normalizeLocale } from "@/lib/i18n";
import { packageCustomerCopy, packageDescription, packageItemTitle } from "@/lib/digital-packages/customer-copy";
import { requestPublicCopy } from "./request-public-copy";
import { existingLocale, findLanguage, isDeferredLanguage } from "@/lib/global-languages.mjs";
import labels from "./package-display-labels.json";

type Messages = Record<keyof ReturnType<typeof packageCustomerCopy>, string>;
export type PackageDisplayPreview = { code: string; labels: Partial<Messages>; catalogue: Record<string, string> };

export function packageDisplayPreview(code: string | undefined, enabled: boolean): PackageDisplayPreview | undefined {
  if (!enabled || !code || !findLanguage(code) || isDeferredLanguage(code) || existingLocale(code)) return;
  const english = packageCustomerCopy("en");
  const display: Partial<Messages> = {};
  const catalogue: Record<string,string> = {};
  if (Object.hasOwn(labels.packs, code)) {
    const pack = labels.packs[code as keyof typeof labels.packs];
    for (const key of Object.keys(labels.sourceKeys) as (keyof typeof labels.sourceKeys)[]) {
      if (english[key] === labels.sourceKeys[key].source) display[key] = pack[key];
    }
    const terms = labels.cataloguePacks[code as keyof typeof labels.cataloguePacks];
    for (const key of Object.keys(labels.catalogueSources) as (keyof typeof labels.catalogueSources)[]) {
      const [kind, item] = key.split(".");
      const source = kind === "description" ? packageDescription(item, "en") : packageItemTitle(item, "en");
      if (source === labels.catalogueSources[key].source) catalogue[key] = terms[key];
    }
  }

  const privateRows = privatePreviewRows(code);
  if (privateRows) {
    for (const key of Object.keys(labels.sourceKeys) as (keyof typeof labels.sourceKeys)[]) {
      const row = privateRows["package.customer." + key];
      if (display[key] === undefined && row?.[0] === english[key]) display[key] = row[1];
    }
    for (const [id, [source, text]] of Object.entries(privateRows)) {
      if (!id.startsWith("package.item.") && !id.startsWith("package.description.")) continue;
      const [, kind, item] = id.split(".");
      const key = kind + "." + item;
      const current = kind === "description" ? packageDescription(item,"en") : packageItemTitle(item,"en");
      if (!Object.hasOwn(catalogue,key) && source === current) catalogue[key] = text;
    }
  }

  // The report-language selector names the language of the purchased report.
  // Keep its submitted values separate from these localized display labels.
  const [supported] = Intl.DisplayNames.supportedLocalesOf([code], { localeMatcher: "lookup" });
  if (supported) {
    const names = new Intl.DisplayNames([supported], { type: "language", fallback: "none" });
    const exactLocale = new Intl.Locale(names.resolvedOptions().locale);
    const requested = new Intl.Locale(code);
    if (exactLocale.language === requested.language && (!requested.script || requested.script === exactLocale.maximize().script)) {
      const englishName = names.of("en");
      const hindiName = names.of("hi");
      if (englishName && english.english === "English") display.english = englishName;
      if (hindiName && english.hindi === "Hindi") display.hindi = hindiName;
    }
  }
  return Object.keys(display).length || Object.keys(catalogue).length ? { code, labels: display, catalogue } : undefined;
}

export async function requestPackageDisplay() {
  const [cookieStore, { preview }] = await Promise.all([cookies(), requestPublicCopy()]);
  const locale = normalizeLocale(cookieStore.get("naksharix-language")?.value);
  const display = packageDisplayPreview(preview?.code, Boolean(preview));
  return { copy: { ...packageCustomerCopy(locale), ...display?.labels }, display, locale };
}
