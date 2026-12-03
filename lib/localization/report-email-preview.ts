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
  const sample = renderReportEmail({
    fullName: "Asha",
    reportRequestId: "SAMPLE",
    downloadUrl: "https://example.invalid/report-request/success?id=SAMPLE",
  }, copy, code, language.direction);
  return {code, nativeName: language.nativeName, direction: language.direction, ...sample};
}
