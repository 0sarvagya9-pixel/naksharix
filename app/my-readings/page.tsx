import { cookies } from "next/headers";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Section } from "@/components/section";
import { SavedKundliReportList } from "@/components/saved-kundli-report-list";
import { requireRole } from "@/lib/auth/roles";
import { prisma } from "@/lib/db";
import { normalizeLocale } from "@/lib/i18n";
import { safeServerTranslation } from "@/lib/i18n-server";
import { accountDate, accountPlanLabel, accountReportStatusLabel, accountWorkspaceCopy } from "@/lib/account/workspace-copy";
import { getManualReport } from "@/lib/manual-catalogue";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ after?: string | string[] }>;

export default async function MyReadingsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireRole(["USER", "ASTROLOGER", "CONSULTANT", "ADMIN", "SUPER_ADMIN"]);
  const { after } = await searchParams;
  const cursor = typeof after === "string" && after ? { id: after, userId: user.id } : undefined;
  const pageSize = 24;
  const [locale, reports, requests] = await Promise.all([
    getServerLocale(),
    prisma.kundliReport.findMany({
      where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 24
    }),
    prisma.reportRequest.findMany({
      where: { userId: user.id },
      select: { id: true, reportSlug: true, planType: true, status: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      cursor, skip: cursor ? 1 : 0, take: pageSize + 1
    })
  ]);
  const title = safeServerTranslation(locale, "myReadings");
  const emptyText = safeServerTranslation(locale, "noSavedReports");
  const accountCopy = accountWorkspaceCopy(locale);

  return (
    <Section>
      <div className="mb-8">
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.22em] text-[#FFD700]"><BookOpen className="h-4 w-4" />{title}</p>
        <h1 className="mt-3 font-cinzel text-4xl font-black">{title}</h1>
      </div>
      {(requests.length > 0 || cursor) && (
        <section className="mb-8" aria-labelledby="requested-reports">
          <h2 id="requested-reports" className="mb-3 font-cinzel text-2xl font-semibold">{safeServerTranslation(locale, "myReportRequests")}</h2>
          <ul className="space-y-2">
            {requests.slice(0, pageSize).map(request => (
              <li key={request.id}>
                <Link href={`/report-request/success?id=${encodeURIComponent(request.id)}`} className="block rounded-lg border border-[#D4AF37]/30 p-4 hover:border-[#FFD700]">
                  <span className="font-semibold">{getManualReport(request.reportSlug)?.name[locale] ?? accountPlanLabel(request.planType, locale)}</span>
                  <span className="mt-1 block text-sm naksh-muted-text">{accountDate(request.createdAt, locale)} · {accountReportStatusLabel(request.status, locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-4 text-sm underline">
            {cursor && <Link href="/my-readings">{accountCopy.latestReportRequests}</Link>}
            {requests.length > pageSize && <Link href={`/my-readings?after=${encodeURIComponent(requests[pageSize - 1].id)}`}>{accountCopy.olderReportRequests}</Link>}
          </div>
        </section>
      )}
      <h2 className="mb-3 font-cinzel text-2xl font-semibold">{accountCopy.savedHistory}</h2>
      <SavedKundliReportList reports={reports} emptyText={emptyText} />
    </Section>
  );
}

async function getServerLocale() {
  const cookieStore = await cookies();
  return normalizeLocale(cookieStore.get("naksharix-language")?.value);
}
