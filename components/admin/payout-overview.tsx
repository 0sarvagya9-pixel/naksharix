"use client";

import { ManualPayoutReview } from "@/components/admin/manual-payout-review";
import { Card, CardContent } from "@/components/ui/card";
import { Section } from "@/components/section";
import { useLanguage } from "@/components/language-provider";
import { financeAmount, financeCopy } from "@/lib/admin/finance-copy";
import { fulfilmentDate } from "@/lib/admin/fulfilment-copy";
import { paymentStatusLabel } from "@/lib/payments/customer-copy";

type Props = {
  balances: { id: string; displayName: string; pending: number; gross: number; paid: number }[];
  payouts: { id: string; name: string; amount: string; status: string; createdAt: string; updatedAt:string; reference:string|null; manualReview:boolean }[];
};

export function PayoutOverview({ balances, payouts }: Props) {
  const { locale } = useLanguage();
  const copy = financeCopy(locale);
  return (
    <div className="star-field">
      <Section lang={locale === "hinglish" ? "hi-Latn" : locale}>
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#FFD700]">{copy.financeOps}</p>
        <h1 className="mt-3 font-cinzel text-4xl font-black">{copy.payoutTitle}</h1>
        <div className="mt-8 grid gap-4">
          {balances.map(({ id, displayName, pending, gross, paid }) => (
            <Card key={id} className="glass">
              <CardContent className="grid gap-2 p-5 md:grid-cols-4">
                <p className="font-cinzel font-bold">{displayName}</p>
                <p className="text-sm naksh-muted-text">{copy.gross} {financeAmount(gross, "INR", locale)}</p>
                <p className="text-sm naksh-muted-text">{copy.paidOut} {financeAmount(paid, "INR", locale)}</p>
                <p className="text-sm text-[#FFD700]">{copy.pending} {financeAmount(pending, "INR", locale)}</p>
              </CardContent>
            </Card>
          ))}
          {!balances.length ? <p className="rounded-lg border border-[#D4AF37]/20 bg-[#061D3C]/70 p-4 text-sm naksh-muted-text">{copy.noBalance}</p> : null}
        </div>
        <h2 className="mt-10 font-cinzel text-2xl font-bold">{copy.recentPayouts}</h2>
        <div className="mt-4 grid gap-4">
          {!payouts.length && <p>{copy.noPayouts}</p>}
          {payouts.map((payout) => (
            <Card key={payout.id} className="border-[#D4AF37]/20 bg-[#061D3C]/75">
              <CardContent className="grid gap-2 p-5 md:grid-cols-4">
                <p className="font-cinzel font-bold">{payout.name}</p>
                <p className="text-sm naksh-muted-text">{financeAmount(payout.amount, "INR", locale)}</p>
                <p className="text-sm naksh-muted-text">{paymentStatusLabel(payout.status, locale)}</p>
                <p className="text-sm naksh-muted-text">{fulfilmentDate(payout.createdAt, locale, true)}</p>
                {payout.reference?<p className="col-span-full text-sm">{payout.reference}</p>:null}
                <ManualPayoutReview row={payout}/>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}
