"use client";

import { useEffect, useState } from "react";
import { ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { Section } from "@/components/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { useLanguage } from "@/components/language-provider";
import { financeAmount, financeCopy } from "@/lib/admin/finance-copy";
import { fulfilmentCopy } from "@/lib/admin/fulfilment-copy";
import { paymentPurposeLabel, paymentStatusLabel } from "@/lib/payments/customer-copy";

type RevenueData = {
  paid: { _sum: { amount: string | null }; _count: number };
  pending: { _sum: { amount: string | null }; _count: number };
  invoices: number;
  subscriptions: number;
  reportSales: { captured: number; review: number };
  reportSalesGoal?: { captured: number; review: number; target: number; remaining: number; progressPercent: number; targetMet: boolean };
  amountsByCurrency: Array<{ status: string; currency: string; _sum: { amount: string | null } }>;
  recent: Array<{ id: string; amount: string; currency: string; status: string; purpose: string; user: { email: string; name: string }; invoice?: { number: string } | null }>;
};

export default function AdminRevenuePage() {
  const { locale } = useLanguage();
  const copy = financeCopy(locale);
  const messages = fulfilmentCopy(locale);
  const numbers = new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN");
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<RevenueData | null>(null);

  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/revenue", { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error();
      const json = await response.json();
      if (!Array.isArray(json.data?.amountsByCurrency) || !Array.isArray(json.data?.recent) || !json.data.reportSales) throw new Error();
      if (!controller.signal.aborted) setData(json.data);
    }).catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const amountLabel = (status: string) => {
    if (!data) return "—";
    const amounts = data.amountsByCurrency.filter(row => row.status === status);
    return amounts.map(row => financeAmount(row._sum.amount, row.currency, locale)).join(" · ") || numbers.format(0);
  };
  const goal = data ? (data.reportSalesGoal ?? {
    captured: data.reportSales.captured,
    review: data.reportSales.review,
    target: 10000,
    remaining: Math.max(0, 10000 - data.reportSales.captured),
    progressPercent: Math.min(100, Number(((data.reportSales.captured / 10000) * 100).toFixed(2))),
    targetMet: data.reportSales.captured >= 10000,
  }) : null;
  const cards = [
    { label: copy.paid, value: amountLabel("PAID"), icon: TrendingUp },
    { label: copy.pendingPayments, value: amountLabel("PENDING"), icon: Wallet },
    { label: copy.invoices, value: data ? numbers.format(data.invoices) : "—", icon: ReceiptText },
    { label: copy.subscriptions, value: data ? numbers.format(data.subscriptions) : "—", icon: TrendingUp },
    { label: copy.captured, value: data ? numbers.format(data.reportSales.captured) : "—", icon: ReceiptText }
  ];

  return (
    <Section lang={locale === "hinglish" ? "hi-Latn" : locale}>
      <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#FFD700]">{copy.revenueOps}</p>
      <h1 className="mt-3 font-cinzel text-4xl font-black">{copy.revenueTitle}</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-5">
        {cards.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="border-[#D4AF37]/20 bg-[#061D3C]/80">
            <CardContent className="pt-5">
              <Icon className="h-5 w-5 text-[#FFD700]" />
              <p className="mt-4 text-2xl font-black">{value}</p>
              <p className="text-sm naksh-muted-text">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      {goal && (
        <Card className="mt-6 border-[#D4AF37]/30 bg-[#061D3C]/80">
          <CardHeader><CardTitle className="font-cinzel text-xl">{copy.salesGoalTitle}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
              <span>{copy.salesGoalTarget}: <strong className="tabular-nums">{numbers.format(goal.captured)} / {numbers.format(goal.target)}</strong></span>
              <span>{copy.salesGoalRemaining}: <strong className="tabular-nums">{numbers.format(goal.remaining)}</strong></span>
              <span>{copy.salesGoalProgress}: <strong className="tabular-nums">{goal.progressPercent}%</strong></span>
            </div>
            <div
              role="progressbar"
              aria-label={copy.salesGoalTitle}
              aria-valuemin={0}
              aria-valuemax={goal.target}
              aria-valuenow={Math.min(goal.captured, goal.target)}
              className="h-3 w-full overflow-hidden rounded-full bg-[#02112C]"
            >
              <div className="h-full bg-[#FFD700] transition-all" style={{ width: `${goal.progressPercent}%` }} />
            </div>
            <p className="text-sm naksh-muted-text">{goal.targetMet ? copy.salesGoalStatusMet : copy.salesGoalStatusOpen}</p>
          </CardContent>
        </Card>
      )}
      {loadFailed && <p role="alert">{messages.unavailable} <button type="button" className="underline" onClick={() => { setLoadFailed(false); setAttempt(current => current + 1); }}>{messages.refresh}</button></p>}
      {data && <p className="mt-4 text-sm naksh-muted-text">{copy.exclusions} {copy.reconcile}: {numbers.format(data.reportSales.review)}</p>}
      <Card className="mt-6 border-[#D4AF37]/20 bg-[#061D3C]/80">
        <CardHeader><CardTitle className="font-cinzel">{copy.recentPayments}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {data?.recent.length === 0 && <p>{copy.noPayments}</p>}
          {data?.recent?.map((payment) => (
            <div key={payment.id} className="rounded-md border border-[#D4AF37]/20 bg-[#02112C]/60 p-3">
              <p className="font-medium">{payment.user.name} - {paymentPurposeLabel(payment.purpose, locale)}</p>
              <p className="text-sm naksh-muted-text">{financeAmount(payment.amount, payment.currency, locale)} - {paymentStatusLabel(payment.status, locale)} - {payment.user.email}</p>
            </div>
          )) ?? <p className="text-sm naksh-muted-text">{!loadFailed && messages.loading}</p>}
        </CardContent>
      </Card>
    </Section>
  );
}
