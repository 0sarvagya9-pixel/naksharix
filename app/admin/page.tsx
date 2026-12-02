"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { adminOverviewCopy, profileApprovalLabel } from "@/lib/admin/overview-copy";
import { fulfilmentDate, fulfilmentState } from "@/lib/admin/fulfilment-copy";
import { accountPlanLabel, accountReportStatusLabel } from "@/lib/account/workspace-copy";
import { paymentStatusLabel } from "@/lib/payments/customer-copy";
import Link from "next/link";
import { CalendarClock, Newspaper, PackageSearch, ShieldCheck, Ticket, Users, Wallet } from "lucide-react";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type AdminAnalytics = {
  users: number;
  revenue: number;
  appointments: number;
  posts: number;
  operational?: {
    shopOrders: number; shopDelivered: number; pujaRequests: number;
    pujasCompleted: number; reportsGenerated: number; reportsDelivered: number;
    supportOpen: number; verifiedPujaPartners: number;
    source: string; externallyVerifiedFulfilment: false;
  };
};
type AstrologerApprovalRow = {
  id: string;
  createdAt: string;
  displayName: string;
  specialization: string;
  languages: string[];
  experienceYears: number;
  consultationPrice: string | number;
  status: string;
  user?: { email?: string | null; name?: string | null } | null;
};

type ReportRequestRow = {
  id: string;
  createdAt: string;
  fullName: string;
  deliveryEmail: string;
  planType: string;
  paymentStatus: string;
  status: string;
  dateOfBirth: string;
  timeOfBirth?: string | null;
  birthPlace?: string | null;
  phone?: string | null;
  concern?: string | null;
  user?: { email?: string | null; name?: string | null } | null;
};
type ConsultationBookingRow = {
  id: string;
  createdAt: string;
  mode: string;
  status: string;
  paymentStatus: string;
  amount: string | number;
  scheduledAt: string;
  question: string;
  metadata?: Record<string, unknown> | null;
  user?: { email?: string | null; name?: string | null } | null;
  astrologerProfile?: {
    displayName?: string | null;
    user?: { email?: string | null; name?: string | null } | null;
  } | null;
};
const adminMetricKeys = ["users", "revenue", "appointments", "posts"] as const;
const operations = [
  { title: "manageUsers", copy: "manageUsersInfo", icon: Users },
  { title: "kundli", copy: "kundliInfo", icon: ShieldCheck },
  { title: "reportOrders", copy: "reportOrdersInfo", icon: Wallet },
  { title: "queue", copy: "queueInfo", icon: ShieldCheck },
  { title: "revenueOps", copy: "revenueOpsInfo", icon: Wallet },
  { title: "shop", copy: "shopInfo", icon: PackageSearch },
  { title: "consultations", copy: "consultationsInfo", icon: CalendarClock },
  { title: "testimonials", copy: "testimonialsInfo", icon: Ticket },
  { title: "blog", copy: "blogInfo", icon: Newspaper },
  { title: "seo", copy: "seoInfo", icon: Newspaper },
  { title: "pricing", copy: "pricingInfo", icon: Wallet },
  { title: "support", copy: "supportInfo", icon: Ticket }
] as const;

export default function AdminPage() {
  const { locale } = useLanguage();
  const copy = adminOverviewCopy(locale);
  const regional = locale === "hi" ? "hi-IN" : "en-IN";
  const numbers = new Intl.NumberFormat(regional);
  const currency = new Intl.NumberFormat(regional, { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [reportRequests, setReportRequests] = useState<ReportRequestRow[]>([]);
  const [astrologerApprovals, setAstrologerApprovals] = useState<AstrologerApprovalRow[]>([]);
  const [bookings, setBookings] = useState<ConsultationBookingRow[]>([]);

  useEffect(() => {
    fetch("/api/admin/analytics").then((r) => r.json()).then((json) => setAnalytics(json.data)).catch(() => setAnalytics(null));
    fetch("/api/admin/report-requests").then((r) => r.json()).then((json) => setReportRequests(json.data?.reportRequests ?? [])).catch(() => setReportRequests([]));
    fetch("/api/admin/astrologers").then((r) => r.json()).then((json) => setAstrologerApprovals(json.data?.profiles ?? [])).catch(() => setAstrologerApprovals([]));
    fetch("/api/admin/bookings").then((r) => r.json()).then((json) => setBookings(json.data?.bookings ?? [])).catch(() => setBookings([]));
  }, []);

  return (
    <Section lang={locale === "hinglish" ? "hi-Latn" : locale}>
      <h1 className="text-4xl font-black">{copy.title}</h1>
      <p className="mt-3 naksh-muted-text">{copy.intro}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/admin/blog">{copy.openBlog}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/revenue">{copy.revenueLink}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/astrologers">{copy.reviewAstrologers}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/payouts">{copy.payout}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/support">{copy.support}</Link>
        </Button>
        <Button variant="outline" asChild><Link href="/admin/puja-offerings">{copy.pujaPrices}</Link></Button>
        <Button variant="outline" asChild><Link href="/admin/puja-bookings">{copy.pujaBookings}</Link></Button>
        <Button variant="outline" asChild><Link href="/admin/puja-partners">{copy.partners}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/shop">{copy.shop}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/shop-orders">{copy.shopOrdersLink}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/manual-report-prices">{copy.reportPrices}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin/operations">{copy.operationsLink}</Link>
        </Button>
      </div>
      <div className="mt-8 grid gap-5 md:grid-cols-4">
        {adminMetricKeys.map((key) => (
          <Card key={key}>
            <CardContent className="pt-5">
              <p className="text-2xl font-black">{analytics ? (key === "revenue" ? currency : numbers).format(analytics[key]) : "—"}</p>
              <p className="capitalize text-sm naksh-muted-text">{copy[key]}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <section className="mt-7" aria-label={copy.metricsLabel}>
        <h2 className="font-cinzel text-2xl font-semibold">{copy.counts}</h2>
        <p className="mt-2 text-sm naksh-muted-text">{copy.metricSource}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {([
            [copy.orders, analytics?.operational?.shopOrders],
            [copy.deliveredOrders, analytics?.operational?.shopDelivered],
            [copy.pujaRequests, analytics?.operational?.pujaRequests],
            [copy.completedPujas, analytics?.operational?.pujasCompleted],
            [copy.pdfs, analytics?.operational?.reportsGenerated],
            [copy.deliveredReports, analytics?.operational?.reportsDelivered],
            [copy.tickets, analytics?.operational?.supportOpen],
            [copy.verifiedPartners, analytics?.operational?.verifiedPujaPartners]
          ] as const).map(([label, value])=>(
            <Card key={label}><CardContent className="pt-5">
              <p className="text-2xl font-black">{value == null ? "—" : numbers.format(value)}</p>
              <p className="text-sm naksh-muted-text">{label}</p>
            </CardContent></Card>
          ))}
        </div>
      </section>
      <Card className="mt-6 overflow-hidden">
        <CardHeader><CardTitle>{copy.approvals}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.18em] text-[#FFD700]">
              <tr className="border-b border-[#D4AF37]/20">
                <th className="py-3 pr-4">{copy.created}</th>
                <th className="py-3 pr-4">{copy.astrologer}</th>
                <th className="py-3 pr-4">{copy.email}</th>
                <th className="py-3 pr-4">{copy.expertise}</th>
                <th className="py-3 pr-4">{copy.languages}</th>
                <th className="py-3 pr-4">{copy.experience}</th>
                <th className="py-3 pr-4">{copy.price}</th>
                <th className="py-3 pr-4">{copy.status}</th>
                <th className="py-3 pr-4">{copy.action}</th>
              </tr>
            </thead>
            <tbody>
              {astrologerApprovals.map((profile) => (
                <tr key={profile.id} className="border-b border-[#D4AF37]/15 naksh-muted-text">
                  <td className="py-3 pr-4">{fulfilmentDate(profile.createdAt, locale)}</td>
                  <td className="py-3 pr-4 text-[#FFFFFF]">{profile.displayName}</td>
                  <td className="py-3 pr-4">{profile.user?.email}</td>
                  <td className="py-3 pr-4">{profile.specialization}</td>
                  <td className="py-3 pr-4">{profile.languages?.join(", ")}</td>
                  <td className="py-3 pr-4">{numbers.format(profile.experienceYears)}+ {copy.years}</td>
                  <td className="py-3 pr-4">{currency.format(Number(profile.consultationPrice))}</td>
                  <td className="py-3 pr-4">{profileApprovalLabel(profile.status, locale)}</td>
                  <td className="py-3 pr-4"><Link className="text-[#FFD700] hover:underline" href="/admin/astrologers">{copy.review}</Link></td>
                </tr>
              ))}
              {!astrologerApprovals.length ? <tr><td colSpan={9} className="py-6 text-center naksh-muted-text">{copy.noAstrologers}</td></tr> : null}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card className="mt-6 overflow-hidden">
        <CardHeader><CardTitle>{copy.bookings}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.18em] text-[#FFD700]">
              <tr className="border-b border-[#D4AF37]/20">
                <th className="py-3 pr-4">{copy.created}</th>
                <th className="py-3 pr-4">{copy.customer}</th>
                <th className="py-3 pr-4">{copy.customerEmail}</th>
                <th className="py-3 pr-4">{copy.astrologer}</th>
                <th className="py-3 pr-4">{copy.astrologerEmail}</th>
                <th className="py-3 pr-4">{copy.type}</th>
                <th className="py-3 pr-4">{copy.bookingTime}</th>
                <th className="py-3 pr-4">{copy.status}</th>
                <th className="py-3 pr-4">{copy.payment}</th>
                <th className="py-3 pr-4">{copy.amount}</th>
                <th className="py-3 pr-4">{copy.question}</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => {
                const metadata = booking.metadata ?? {};
                const customerName = String(metadata.customerName ?? booking.user?.name ?? "-");
                const customerEmail = String(metadata.customerEmail ?? booking.user?.email ?? "-");
                return (
                  <tr key={booking.id} className="border-b border-[#D4AF37]/15 naksh-muted-text">
                    <td className="py-3 pr-4">{fulfilmentDate(booking.createdAt, locale)}</td>
                    <td className="py-3 pr-4 text-[#FFFFFF]">{customerName}</td>
                    <td className="py-3 pr-4">{customerEmail}</td>
                    <td className="py-3 pr-4">{booking.astrologerProfile?.displayName ?? booking.astrologerProfile?.user?.name ?? "-"}</td>
                    <td className="py-3 pr-4">{booking.astrologerProfile?.user?.email ?? "-"}</td>
                    <td className="py-3 pr-4">{fulfilmentState(booking.mode, locale)}</td>
                    <td className="py-3 pr-4">{fulfilmentDate(booking.scheduledAt, locale)}</td>
                    <td className="py-3 pr-4">{fulfilmentState(booking.status, locale)}</td>
                    <td className="py-3 pr-4">{paymentStatusLabel(booking.paymentStatus, locale)}</td>
                    <td className="py-3 pr-4">{currency.format(Number(booking.amount ?? 0))}</td>
                    <td className="max-w-[18rem] truncate py-3 pr-4">{booking.question}</td>
                  </tr>
                );
              })}
              {!bookings.length ? <tr><td colSpan={11} className="py-6 text-center naksh-muted-text">{copy.noBookings}</td></tr> : null}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card id="report-requests" className="mt-6 overflow-hidden scroll-mt-24">
        <CardHeader><CardTitle>{copy.reports}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.18em] text-[#FFD700]">
              <tr className="border-b border-[#D4AF37]/20">
                <th className="py-3 pr-4">{copy.created}</th>
                <th className="py-3 pr-4">{copy.user}</th>
                <th className="py-3 pr-4">{copy.email}</th>
                <th className="py-3 pr-4">{copy.plan}</th>
                <th className="py-3 pr-4">{copy.payment}</th>
                <th className="py-3 pr-4">{copy.status}</th>
                <th className="py-3 pr-4">{copy.dob}</th>
                <th className="py-3 pr-4">{copy.time}</th>
                <th className="py-3 pr-4">{copy.place}</th>
                <th className="py-3 pr-4">{copy.phone}</th>
                <th className="py-3 pr-4">{copy.concern}</th>
                <th className="py-3 pr-4">{copy.action}</th>
              </tr>
            </thead>
            <tbody>
              {reportRequests.map((request) => (
                <tr key={request.id} className="border-b border-[#D4AF37]/15 naksh-muted-text">
                  <td className="py-3 pr-4">{fulfilmentDate(request.createdAt, locale)}</td>
                  <td className="py-3 pr-4 text-[#FFFFFF]">{request.fullName}</td>
                  <td className="py-3 pr-4">{request.deliveryEmail || request.user?.email}</td>
                  <td className="py-3 pr-4">{accountPlanLabel(request.planType, locale)}</td>
                  <td className="py-3 pr-4">{paymentStatusLabel(request.paymentStatus, locale)}</td>
                  <td className="py-3 pr-4">{accountReportStatusLabel(request.status, locale)}</td>
                  <td className="py-3 pr-4">{fulfilmentDate(request.dateOfBirth, locale, true)}</td>
                  <td className="py-3 pr-4">{request.timeOfBirth ?? "-"}</td>
                  <td className="py-3 pr-4">{request.birthPlace ?? "-"}</td>
                  <td className="py-3 pr-4">{request.phone ?? "-"}</td>
                  <td className="max-w-[16rem] truncate py-3 pr-4">{request.concern ?? "-"}</td>
                  <td className="py-3 pr-4"><Link className="text-[#FFD700] hover:underline" href={`/admin/report-requests/${request.id}`}>{copy.details}</Link></td>
                </tr>
              ))}
              {!reportRequests.length ? <tr><td colSpan={12} className="py-6 text-center naksh-muted-text">{copy.noReports}</td></tr> : null}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card className="mt-6">
        <CardHeader><CardTitle>{copy.operationalReporting}</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm naksh-muted-text">
          <p>{copy.reportingInfo}</p>
          <p>{copy.readinessInfo}</p>
          <Button variant="outline" asChild><Link href="/admin/readiness">{copy.readiness}</Link></Button>
        </CardContent>
      </Card>
      <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {operations.map(({ title, copy: description, icon: Icon }) => (
          <Card key={title} className="border-[#D4AF37]/20 bg-[#061D3C]/80">
            <CardContent className="p-5">
              <Icon className="h-5 w-5 text-[#FFD700]" />
              <h2 className="mt-4 font-cinzel text-lg font-bold">{copy[title]}</h2>
              <p className="mt-2 text-sm leading-6 naksh-muted-text">{copy[description]}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
}


