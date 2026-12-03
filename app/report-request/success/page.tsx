import Link from "next/link";
import { redirect } from "next/navigation";
import { ReportPaymentStatus } from "@prisma/client";
import { CheckCircle2, Clock3, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Section } from "@/components/section";
import { getCurrentUser } from "@/lib/auth/jwt";
import { isAdmin } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { normalizeLocale, type Locale } from "@/lib/i18n";
import { safeServerTranslation } from "@/lib/i18n-server";
import { getManualReport } from "@/lib/manual-catalogue";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { decodeAutomaticReportInput,autoReportDeliveryMessage,needsOriginalGuardianConfirmation } from "@/lib/reports/automatic-report-input";
import { AutomaticReportProgress } from "@/components/report-request/automatic-report-progress";
import {correctionCopy} from "@/lib/reports/report-correction-copy";
import {fixedReportCheckout,hasCurrentPaidReportEntitlement} from "@/lib/reports/paid-entitlement";
import {requestReportDeliveryDisplay} from "@/lib/localization/report-delivery-display";
import {reportEmailPreview, reportEmailPreviewLabel} from "@/lib/localization/report-email-preview";
import {reportDeliveryCopy} from "@/lib/reports/delivery-copy";

type SearchParams = Promise<{ id?: string }>;

export default async function ReportRequestSuccessPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo="+encodeURIComponent("/report-request/success"+(params.id?"?id="+encodeURIComponent(params.id):"")));
  if (!params.id) redirect("/profile");

  const locale = await readLocale();
  const report = await prisma.reportRequest.findUnique({ where: { id: params.id } });
  if (!report || (!isAdmin(user) && report.userId !== user.id)) redirect("/profile");

  const display=await requestReportDeliveryDisplay();
  const copy={...reportDeliveryCopy(locale),...display?.labels};
  const catalogueReport = getManualReport(report.reportSlug);
  const reportName = catalogueReport?.name[locale] ?? report.reportSlug;
  const showAdminBypass = report.adminBypass && isAdmin(user);
  const recordedPaid=report.paymentStatus===ReportPaymentStatus.PAID;
  const paid=recordedPaid&&(!fixedReportCheckout(report.reportSlug)||await hasCurrentPaidReportEntitlement(report));
  const automatic=Boolean(decodeAutomaticReportInput(report.concern));
  const guardianNeeded=needsOriginalGuardianConfirmation(report);
  const ready=!guardianNeeded&&Boolean(report.generatedPdfSize&&(report.generatedPdfBytes||report.generatedPdfStorageKey));
  const emailPreview = paid && ready && report.userId === user.id && display
    ? reportEmailPreview(display.code)
    : undefined;
  const revisions = paid && report.userId===user.id ? await prisma.reportRevision.findMany({where:{reportRequestId:report.id},
    select:{version:true,status:true},orderBy:{version:"desc"}}) : [];
  const revisedReady = revisions.some(v=>v.status==="READY");
  const revisionCopy = correctionCopy[locale];
  const canCorrect = paid && report.userId===user.id && !report.adminBypass && (ready||report.status==="NEEDS_INFO"||guardianNeeded) &&
    !revisions.some(v=>v.status==="PENDING"||v.status==="GENERATING");
  const sent=report.deliveryStatus==="email_sent"&&Boolean(report.emailSentAt);
  const pending=!guardianNeeded&&automatic&&paid&&!sent&&["auto_queued","auto_generating","auto_generation_retry","auto_email_ready","auto_email_retry","auto_email_uncertain","auto_sending"].includes(report.deliveryStatus);
  const canRetry=pending&&env.AUTO_REPORT_DELIVERY_ENABLED==="true"&&report.userId===user.id;

  return (
    <Section className="max-w-3xl">
      <Card className="glass border-[#D4AF37]/30 text-center">
        <CardHeader>
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-emerald-300/30 bg-emerald-300/10 text-emerald-300">
            {paid ? <CheckCircle2 className="h-7 w-7" /> : <Clock3 className="h-7 w-7" />}
          </div>
          <CardTitle className="mt-3 font-cinzel text-3xl text-[#FFFFFF]">{safeServerTranslation(locale, "reportRequestReceived")}</CardTitle>
          <p className="naksh-muted-text">{reportName}</p>
        </CardHeader>
        <CardContent className="space-y-4 naksh-muted-text">
          {showAdminBypass ? (
            <div className="mx-auto flex w-fit items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-2 text-sm text-[#FFD700]">
              <ShieldCheck className="h-4 w-4" />
              {safeServerTranslation(locale, "adminTestingModePaymentBypassed")}
            </div>
          ) : null}

          {paid ? (
            <p className="rounded-lg border border-emerald-300/20 bg-emerald-300/10 p-4 text-emerald-100">
              {revisedReady?revisionCopy.revisedReady:guardianNeeded?revisionCopy.guardianRequired:sent?copy.sent:ready?copy.ready:automatic?autoReportDeliveryMessage(locale):copy.paidReview}
            </p>
          ) : recordedPaid ? <p className="rounded-lg border border-[#D4AF37]/20 p-4">{copy.reconciliation}</p> : report.paymentStatus==="REFUNDED" ? <p className="rounded-lg border border-[#D4AF37]/20 p-4">{copy.refunded}</p> : (
            <p className="rounded-lg border border-[#D4AF37]/20 bg-[#D4AF37]/10 p-4">
              {copy.manual}
            </p>
          )}

          {(paid||showAdminBypass)&&ready?<Button asChild><Link href={`/api/report-requests/${report.id}/download`}>{copy.download}</Link></Button>:<p>{copy.downloadPending}</p>}
          {emailPreview && <details className="rounded-lg border p-4 text-start">
            <summary className="cursor-pointer font-semibold">
              {reportEmailPreviewLabel[locale]} · <span lang={emailPreview.code} dir={emailPreview.direction}>{emailPreview.nativeName}</span>
            </summary>
            <div lang={emailPreview.code} dir={emailPreview.direction} className="mt-3 space-y-3">
              <strong>{emailPreview.subject}</strong>
              <p className="whitespace-pre-wrap break-words">{emailPreview.text}</p>
            </div>
          </details>}
          {revisions.length>0&&<section aria-label={revisionCopy.versions} className="space-y-2 rounded-lg border p-4">
            <h2 className="font-semibold">{revisionCopy.versions}</h2>
            {revisions.map(v=><p key={v.version}>{revisionCopy.version} {v.version} · {v.status==="READY"?
              <Link className="underline" href={`/api/report-requests/${report.id}/revisions/${v.version}`}>{revisionCopy.download}</Link>:
              v.status==="DECLINED"?revisionCopy.declined:v.status==="GENERATING"?revisionCopy.generating:revisionCopy.pending}</p>)}</section>}
          {canCorrect&&<Button asChild variant="outline"><Link href={`/report-request/${report.id}/correct`}>{revisionCopy.title}</Link></Button>}
          {automatic&&paid&&!sent&&report.deliveryError?<p className="rounded-lg border border-[#D4AF37]/20 p-3 text-sm">{report.deliveryStatus==="auto_email_uncertain"?copy.emailUncertain:copy.deliveryReview}</p>:null}
          {automatic&&paid&&<AutomaticReportProgress id={report.id} pending={pending} canRetry={canRetry} display={display}/>}
          {automatic&&!sent&&paid&&<p className="text-xs">{copy.verifyEmail}</p>}
          <p className="text-xs break-all">{copy.reference}: {report.id}</p>
          <p>{copy.email}: <span className="text-foreground">{report.deliveryEmail}</span></p>
          <p>{safeServerTranslation(locale, "needHelpCare")}</p>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button asChild><Link href="/my-readings">{copy.readings}</Link></Button>
            <Button variant="outline" asChild><Link href="/reports">{copy.browse}</Link></Button>
          </div>
        </CardContent>
      </Card>
    </Section>
  );
}

async function readLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return normalizeLocale(cookieStore.get("naksharix-language")?.value);
}
