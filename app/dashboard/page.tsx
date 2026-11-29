"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, FileText, History, LayoutDashboard, MoonStar, ShieldCheck, Sparkles } from "lucide-react";
import { PaymentHistory } from "@/components/payment-history";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BecomeAstrologerButton } from "@/components/become-astrologer-button";
import { useLanguage } from "@/components/language-provider";
import { accountWorkspaceCopy } from "@/lib/account/workspace-copy";

type DashboardUser = { role?: string | null; effectiveRole?: string | null; name?: string | null; email?: string | null };

const activeTools = [
  { title: "kundli", href: "/kundli", description: "kundliCopy", icon: MoonStar },
  { title: "numerology", href: "/numerology", description: "numerologyCopy", icon: Sparkles },
  { title: "reports", href: "/reports", description: "reportsCopy", icon: ClipboardList },
  { title: "panchang", href: "/panchang", description: "panchangCopy", icon: MoonStar },
  { title: "transits", href: "/transits", description: "transitsCopy", icon: Sparkles },
  { title: "calculators", href: "/free-calculators", description: "calculatorsCopy", icon: FileText },
  { title: "writtenGuidance", href: "/ask-astrologer", description: "writtenGuidanceCopy", icon: ClipboardList },
  { title: "pujaInfo", href: "/puja-enquiry", description: "pujaInfoCopy", icon: Sparkles },
  { title: "learning", href: "/learn", description: "learningCopy", icon: FileText }
] as const;

export default function DashboardPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const copy = accountWorkspaceCopy(locale);
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [checkingRole, setCheckingRole] = useState(true);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((json) => {
        if (mounted) setUser(json?.data?.user ?? null);
      })
      .catch(() => {
        if (mounted) setUser(null);
      })
      .finally(() => {
        if (mounted) setCheckingRole(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const role = user?.effectiveRole || user?.role || "USER";
  const accountRole = user?.role || "USER";
  const showBecomeAstrologer = !checkingRole && accountRole === "USER" && role === "USER";

  useEffect(() => {
    if (checkingRole) return;
    if (role === "ASTROLOGER") router.replace("/astrologer/dashboard");
  }, [checkingRole, role, router]);

  if (checkingRole || role === "ASTROLOGER") {
    return <Section className="star-field"><p className="text-sm naksh-muted-text">{copy.loadingDashboard}</p></Section>;
  }

  if (role === "CONSULTANT") {
    return (
      <Section className="star-field">
        <Card className="glass">
          <CardContent className="p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#FFD700]">{copy.consultantPortal}</p>
            <h1 className="mt-3 font-cinzel text-3xl font-black">{copy.consultationHold}</h1>
            <p className="mt-3 naksh-muted-text">{copy.consultationHoldCopy}</p>
          </CardContent>
        </Card>
      </Section>
    );
  }

  return (
    <Section className="star-field">
      <div className="relative overflow-hidden rounded-lg border border-[#D4AF37]/25 bg-[linear-gradient(135deg,rgba(72,36,128,0.78),rgba(18,9,31,0.94)_58%,rgba(166,119,42,0.48))] p-6 sm:p-8">
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#FFD700]">{copy.dashboardEyebrow}</p>
            <h1 className="mt-3 font-cinzel text-4xl font-black">{copy.accountWorkspace}</h1>
            <p className="mt-3 max-w-2xl naksh-muted-text">
              {copy.dashboardIntro}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild><Link href="/kundli">{copy.kundli}</Link></Button>
              <Button variant="outline" asChild><Link href="/reports">{copy.viewReports}</Link></Button>
              <Button variant="outline" asChild><Link href="/free-calculators">{copy.calculators}</Link></Button>
              <Button variant="outline" asChild><Link href="/support">{copy.supportCentre}</Link></Button>
              {showBecomeAstrologer ? <BecomeAstrologerButton /> : null}
            </div>
          </div>
          <div className="grid h-20 w-20 place-items-center rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10">
            <LayoutDashboard className="h-9 w-9 text-[#FFD700]" />
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <StatusCard title={copy.savedHistory} copy={copy.savedHistoryCopy} />
        <StatusCard title={copy.reportRequests} copy={copy.reportRequestsCopy} />
        <StatusCard title={copy.premiumPdfs} copy={copy.premiumPdfsCopy} />
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {activeTools.map(({ title, href, description, icon: Icon }) => (
          <Card key={title} className="border-[#D4AF37]/20 bg-[#061D3C]/80">
            <CardContent className="p-5">
              <Icon className="h-5 w-5 text-[#FFD700]" />
              <h2 className="mt-4 font-cinzel text-lg font-bold">{copy[title]}</h2>
              <p className="mt-2 text-sm leading-6 naksh-muted-text">{copy[description]}</p>
              <Button className="mt-4 w-full" variant="outline" asChild><Link href={href}>{copy.open}</Link></Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <Card className="border-[#D4AF37]/20 bg-[#061D3C]/80">
          <CardHeader><CardTitle className="font-cinzel">{copy.futureModules}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {[copy.shop, copy.consultationMarketplace, copy.transitPredictions].map((item) => (
              <div key={item} className="flex items-center justify-between rounded-md border border-[#D4AF37]/20 bg-[#02112C]/60 p-3 text-sm">
                <span>{item}</span>
                <span className="rounded-full border border-[#D4AF37]/30 px-2 py-1 text-xs text-[#FFD700]">{copy.comingSoon}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="border-[#D4AF37]/20 bg-[#061D3C]/80">
          <CardHeader><CardTitle className="font-cinzel">{copy.trustNotes}</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm leading-6 naksh-muted-text">
            <p className="rounded-md border border-[#D4AF37]/20 bg-[#02112C]/60 p-3"><ShieldCheck className="mr-2 inline h-4 w-4 text-[#00f5a0]" />{copy.guidanceBoundary}</p>
            <p className="rounded-md border border-[#D4AF37]/20 bg-[#02112C]/60 p-3"><History className="mr-2 inline h-4 w-4 text-[#00f5a0]" />{copy.historyBoundary}</p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6">
        <PaymentHistory />
      </div>
    </Section>
  );
}

function StatusCard({ title, copy }: { title: string; copy: string }) {
  return (
    <Card className="border-[#D4AF37]/20 bg-[#061D3C]/80">
      <CardContent className="p-5">
        <FileText className="h-5 w-5 text-[#FFD700]" />
        <h2 className="mt-4 font-cinzel text-lg font-bold">{title}</h2>
        <p className="mt-2 text-sm leading-6 naksh-muted-text">{copy}</p>
      </CardContent>
    </Card>
  );
}
