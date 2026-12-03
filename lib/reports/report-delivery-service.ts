import type { EmailSendResult } from "@/lib/email/types";
import { getEmailReadiness, sendEmail } from "@/lib/email/email-service";

import { env } from "@/lib/env";
import { getManualReport } from "@/lib/manual-catalogue";
import { reportEmailCopy } from "@/lib/reports/report-email-copy";
import type { ReportRequest } from "@prisma/client";

export const REPORT_LEASE_MS = 5 * 60_000;
const REPLAY_WINDOW_MS = 23 * 3600_000;

export function hasActiveReportLease(row: Pick<ReportRequest, "deliveryStatus" | "updatedAt">) {
  return ["auto_generating", "auto_sending", "admin_sending"].includes(row.deliveryStatus) &&
    Date.now() - row.updatedAt.getTime() < REPORT_LEASE_MS;
}

export function requiresEmailReconciliation(row: Pick<ReportRequest, "deliveryStatus" | "generatedAt" | "deliveryError">) {
  if (row.deliveryStatus === "admin_email_review") return true;
  if (row.deliveryStatus === "auto_email_review") {
    return row.deliveryError !== "Registered account email changed. Contact support to verify the delivery address.";
  }
  const uncertain = ["auto_sending", "auto_email_uncertain", "admin_sending", "admin_email_uncertain"];
  return uncertain.includes(row.deliveryStatus) &&
    (!row.generatedAt || Date.now() - row.generatedAt.getTime() >= REPLAY_WINDOW_MS);
}

// Every sender must submit the same body when replaying the same provider idempotency key.
export function reportDeliveryMessage(row: Pick<ReportRequest, "id" | "reportSlug" | "language" | "fullName">, to: string) {
  const language: "hi" | "hinglish" | "en" = row.language === "hi" || row.language === "hinglish" ? row.language : "en";
  const url = new URL("/report-request/success", env.NEXT_PUBLIC_APP_URL);
  url.searchParams.set("id", row.id);
  return { to, fullName: row.fullName, reportRequestId: row.id, language,
    reportName: getManualReport(row.reportSlug)?.name[language] ?? reportEmailCopy(language).fallbackTitle,
    downloadUrl: url.toString() };
}

function htmlEscape(s:string){return s.replace(/[&<>"\x27]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","\x27":"&#39;"}[ch]??ch));}

export function getReportDeliveryReadiness() {
  return getEmailReadiness();
}

export async function sendReportDeliveryEmail(input: {
  to: string;
  fullName: string;
  reportRequestId: string;
  downloadUrl: string;
  reportName?: string;
  language?: "en"|"hi"|"hinglish";
  version?: number;
}): Promise<EmailSendResult> {
  const readiness = getReportDeliveryReadiness();
  if (!readiness.emailEnabled) {
    return { sent: false, reason: readiness.reason, missing: readiness.missing };
  }

  const locale = input.language ?? "en";
  const copy = reportEmailCopy(locale);
  return sendEmail({
    to: input.to,
    idempotencyKey: "naksharix/report-delivery/" + input.reportRequestId + (input.version ? "/v"+input.version : ""),
    requireProviderReceipt: true,
    ...renderReportEmail(input, copy, locale === "hinglish" ? "hi-Latn" : locale)
  });
}

export type ReportEmailContent = Omit<ReturnType<typeof reportEmailCopy>, "version">;

export function renderReportEmail(
  input: { fullName: string; reportRequestId: string; downloadUrl: string; reportName?: string },
  copy: ReportEmailContent,
  language: string,
  direction: "ltr" | "rtl" = "ltr"
) {
  const title = input.reportName ?? copy.fallbackTitle;
  const greeting = `${copy.greeting} ${input.fullName},`;
  const {ready, button, subject, tagline, referenceLabel, supportLabel, privacy, disclaimer} = copy;
  const html=`<div lang="${htmlEscape(language)}"${direction === "rtl" ? ' dir="rtl"' : ""} style="margin:0;padding:24px 10px;background:#f8f2e9;font-family:Arial,sans-serif;color:#342b36"><table role="presentation" style="width:100%;max-width:620px;margin:auto;border-collapse:collapse;background:white;border:1px solid #e0c49a;border-radius:14px"><tr><td style="padding:28px;background:#261e34;color:#fff"><img src="https://www.naksharix.com/images/naksharix-final-logo-symbol.png" width="58" height="58" alt="Naksharix" style="display:block;margin-bottom:10px"/><div style="font-family:Georgia,serif;letter-spacing:3px;font-size:23px;font-weight:bold;color:#f7d28d">NAKSHARIX</div><p style="margin:8px 0 0;font-size:13px">${htmlEscape(tagline)}</p></td></tr><tr><td style="padding:28px"><h1 style="font-size:22px;color:#762e42;margin:0 0 15px">${htmlEscape(title)}</h1><p>${htmlEscape(greeting)}</p><p style="line-height:1.7">${htmlEscape(ready)}</p><p style="margin:26px 0"><a href="${htmlEscape(input.downloadUrl)}" style="background:#762e42;color:#fff;border-radius:8px;padding:14px 20px;display:inline-block;font-weight:bold;text-decoration:none">${htmlEscape(button)}</a></p><p style="font-size:13px;line-height:1.6">${htmlEscape(referenceLabel)}: ${htmlEscape(input.reportRequestId)}<br>${htmlEscape(privacy)}</p><p style="font-size:12px;line-height:1.6;color:#665c68">${htmlEscape(disclaimer)}</p></td></tr><tr><td style="background:#fbf4e7;padding:18px 28px;color:#5c4550;font-size:12px;line-height:1.6">NAKSHARIX · <a href="https://www.naksharix.com">www.naksharix.com</a><br>${htmlEscape(supportLabel)}: <a href="mailto:care@naksharix.com">care@naksharix.com</a></td></tr></table></div>`;
  return {
    subject,
    html,
    text: [
      "NAKSHARIX",
      title,
      greeting,
      "",
      ready,
      `${button}: ${input.downloadUrl}`,
      `${referenceLabel}: ${input.reportRequestId}`,
      privacy,
      `${supportLabel}: care@naksharix.com | www.naksharix.com`,
      "",
      disclaimer
    ].join("\n")
  };
}
