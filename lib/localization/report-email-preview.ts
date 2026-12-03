import "server-only";
import {findLanguage, isDeferredLanguage} from "@/lib/global-languages.mjs";
import {reportEmailCopy} from "@/lib/reports/report-email-copy";
import {renderReportEmail, type ReportEmailContent} from "@/lib/reports/report-delivery-service";
import {privatePreviewRows} from "./private-preview";

export const reportEmailPreviewLabel = {
  en: "Sample report email",
  hi: "रिपोर्ट ईमेल का नमूना",
  hinglish: "Report email ka namoona",
};

export function reportEmailPreview(code: string) {
  const language = findLanguage(code);
  if (!language || isDeferredLanguage(code)) return;
  const rows = privatePreviewRows(code);
  if (!rows) return;
  const english = reportEmailCopy("en");
  const copy = {} as ReportEmailContent;
  for (const key of Object.keys(english) as (keyof typeof english)[]) {
    if (key === "version") continue;
    const row = rows["email.reportDelivery." + key];
    if (!row || row[0] !== english[key] || !row[1].trim() || /[\r\n\u0000-\u001f\u007f]/.test(row[1])) return;
    copy[key] = row[1];
  }
  // The report heading has no field placeholder. Some source-aligned imports appended an editor field name.
  if (/[\p{Ll}\p{Lo}\p{M}]Name$/u.test(copy.fallbackTitle)) return;
  const normalized = Object.values(copy).map(value => value.normalize("NFKC").replace(/[\s\p{P}]+/gu, " ").trim().toLowerCase());
  if (new Set(normalized).size !== normalized.length) return;
  for (const [key, value] of Object.entries(copy)) {
    const source = english[key as keyof ReportEmailContent];
    // Match the case-sensitive, ASCII-boundary token policy of the regional draft importer.
    const regionalTokens = /\b(?:NAKSHARIX|Naksharix|PDF)\b/g;
    const actual = value.match(regionalTokens)?.sort().join("|") ?? "";
    const expected = source.match(regionalTokens)?.sort().join("|") ?? "";
    if (actual !== expected) return;
  }
  const sample = renderReportEmail({
    fullName: "Asha",
    reportRequestId: "SAMPLE",
    downloadUrl: "https://example.invalid/report-request/success?id=SAMPLE",
  }, copy, code, language.direction);
  return {code, nativeName: language.nativeName, direction: language.direction, ...sample};
}
