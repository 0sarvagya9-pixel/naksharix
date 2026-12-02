"use client";

import Link from "next/link";
import { Section } from "@/components/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PushPreferences } from "@/components/push-preferences";
import { useLanguage } from "@/components/language-provider";
import { accountDate, accountPlanLabel, accountReportStatusLabel, accountRoleLabel, accountWorkspaceCopy } from "@/lib/account/workspace-copy";
import { paymentStatusLabel } from "@/lib/payments/customer-copy";

type ProfileProps = {
  user: { name: string; email: string; role: string };
  reportRequests: Array<{ id: string; planType: string; createdAt: string; paymentStatus: string; status: string; deliveryEmail: string; deliveryStatus: string; canDownload: boolean }>;
  kundliReports: Array<{ id: string; name: string; birthPlace: string; birthDate: string; timeOfBirth: string }>;
  features: { membership: boolean; expert: boolean; business: boolean; packages: boolean };
};

export function CustomerProfile({ user, reportRequests, kundliReports, features }: ProfileProps) {
  const { locale } = useLanguage();
  const copy = accountWorkspaceCopy(locale);
  return (
    <Section>
      <Card className="glass">
        <CardHeader>
          <CardTitle className="font-cinzel">{copy.profileTitle}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm naksh-muted-text sm:grid-cols-2">
          <p><span className="text-foreground">{copy.name}:</span> {user.name}</p>
          <p><span className="text-foreground">{copy.email}:</span> {user.email}</p>
          <p><span className="text-foreground">{copy.role}:</span> {accountRoleLabel(user.role, locale)}</p>
          <p><span className="text-foreground">{copy.status}:</span> {copy.active}</p>
        </CardContent>
      </Card>

      <PushPreferences/>
      {features.membership?<Link className="mt-5 inline-block font-semibold underline" href="/ai-membership">{copy.aiMembership}</Link>:null}
      {features.expert?<Link className="mt-5 inline-block font-semibold underline" href="/expert-services">{copy.expertRequests}</Link>:null}
      {features.business?<Link className="mt-5 inline-block font-semibold underline" href="/business-workspace">{copy.businessWorkspace}</Link>:null}
      {features.packages?<Link className="mt-5 ml-4 inline-block font-semibold underline" href="/digital-packages">{copy.packageOrders}</Link>:null}
      <Card className="glass mt-6">
        <CardHeader>
          <CardTitle className="font-cinzel">{copy.ordersRequests}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {reportRequests.map((request) => (
            <div key={request.id} className="flex flex-col gap-2 rounded-lg border border-[#D4AF37]/20 bg-[#061D3C]/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-foreground">{accountPlanLabel(request.planType, locale)}</p>
                <p className="naksh-muted-text">{accountDate(new Date(request.createdAt), locale)} | {["PAID", "ADMIN_BYPASS", "PENDING", "FAILED", "REFUNDED"].includes(request.paymentStatus) ? paymentStatusLabel(request.paymentStatus, locale) : copy.unknownStatus} | {accountReportStatusLabel(request.status, locale)}</p>
                <p className="naksh-muted-text">{copy.delivery}: {request.deliveryEmail}</p>
                <p className="text-xs text-[#FFD700]">{request.deliveryStatus==="email_sent"?copy.emailAccepted:request.deliveryStatus.startsWith("auto_")?copy.autoProcessing:copy.manualProcessing}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link className="text-[#FFD700] hover:underline" href={`/report-request/success?id=${request.id}`}>{copy.view}</Link>
                {request.canDownload ? <Link className="text-[#00f5a0] hover:underline" href={`/api/report-requests/${request.id}/download`}>{copy.downloadPdf}</Link> : null}
              </div>
            </div>
          ))}
          {!reportRequests.length ? <p className="naksh-muted-text">{copy.noRequests}</p> : null}
        </CardContent>
      </Card>

      <Card className="glass mt-6">
        <CardHeader>
          <CardTitle className="font-cinzel">{copy.savedHistory}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {kundliReports.map((report) => (
            <div key={report.id} className="flex flex-col gap-2 rounded-lg border border-[#D4AF37]/20 bg-[#061D3C]/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-foreground">{report.name}</p>
                <p className="naksh-muted-text">{report.birthPlace} | {report.birthDate} {report.timeOfBirth}</p>
                <p className="text-xs text-[#FFD700]">{copy.savedFromSession}</p>
              </div>
              <Link className="text-[#FFD700] hover:underline" href={`/kundli/report/${report.id}`}>{copy.open}</Link>
            </div>
          ))}
          {!kundliReports.length ? <p className="naksh-muted-text">{copy.noSavedKundli}</p> : null}
        </CardContent>
      </Card>
    </Section>
  );
}
