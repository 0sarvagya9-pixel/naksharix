"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";
import { secureFetch } from "@/lib/security/csrf";
import { billingDraftViewSchema, billingPeriodBounds, type BillingDraftView } from "@/lib/business-integrations/billing-contract";
import { businessBillingCopy, billingErrorCode } from "@/lib/business-integrations/billing-copy";
import { businessMoney, businessNumber } from "@/lib/business-integrations/workspace-copy";

type Notice = keyof typeof businessBillingCopy.en;
export function BusinessBillingDrafts({ tenantId, periods, active }: { tenantId: string; periods: string[]; active: boolean }) {
  const { locale } = useLanguage(), copy = businessBillingCopy[locale];
  const periodId = useId();
  const [drafts, setDrafts] = useState<BillingDraftView[]>([]), [period, setPeriod] = useState("");
  const [loaded, setLoaded] = useState(false), [enabled, setEnabled] = useState(false), [busy, setBusy] = useState(false), [notice, setNotice] = useState<Notice | null>(null);
  const inFlight = useRef(false), sequence = useRef(0);
  const closedPeriods = periods.filter(value => { const bounds = billingPeriodBounds(value); return bounds && bounds.end <= new Date(); });
  const refresh = useCallback(async () => {
    const current = ++sequence.current;
    try {
      const response = await fetch("/api/business-workspace/billing?tenantId=" + encodeURIComponent(tenantId), { cache: "no-store" });
      const result = await response.json();
      if (current !== sequence.current) return;
      const parsed = billingDraftViewSchema.array().safeParse(result?.data?.drafts);
      if (!response.ok || !parsed.success || typeof result?.data?.enabled !== "boolean" || parsed.data.some(draft => draft.tenantId !== tenantId)) throw new Error("Unconfirmed billing response");
      setDrafts(parsed.data); setEnabled(result.data.enabled); setLoaded(true);
    } catch {
      if (current === sequence.current) { setEnabled(false); setLoaded(true); setNotice("unavailable"); }
    }
  }, [tenantId]);
  useEffect(() => { const pending = sequence; void refresh(); return () => { pending.current++; }; }, [refresh]);

  async function prepare(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !period) return;
    inFlight.current = true; sequence.current++; setBusy(true); setNotice(null);
    try {
      const response = await secureFetch("/api/business-workspace/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tenantId, period }), silent: true });
      const result = await response.json();
      const parsed = billingDraftViewSchema.safeParse(result?.data?.draft);
      if (!response.ok) { setNotice(billingErrorCode(result?.details?.billingCode) ?? "unconfirmed"); return; }
      if (!parsed.success || parsed.data.tenantId !== tenantId || parsed.data.period !== period || typeof result?.data?.created !== "boolean") { setNotice("unconfirmed"); return; }
      setDrafts(previous => [parsed.data, ...previous.filter(draft => draft.id !== parsed.data.id)].sort((a, b) => b.period.localeCompare(a.period)));
      setNotice("saved");
    } catch { setNotice("unconfirmed"); }
    finally { inFlight.current = false; setBusy(false); }
  }
  function download(draft: BillingDraftView) {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ disclosure: copy.disclosure, ...draft }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "naksharix-billing-draft-" + draft.period + ".json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="mt-6 rounded-xl border border-[#dfc5ac] bg-[#fff8ee] p-4" aria-label={copy.title}>
    <h3 className="font-bold">{copy.title}</h3><p className="mt-2 text-sm">{copy.disclosure}</p>
    {!loaded ? <p role="status">{copy.loading}</p> : null}
    {enabled && active ? <form onSubmit={prepare} aria-busy={busy} className="mt-4 flex flex-wrap items-end gap-3">
      <div className="text-sm"><label htmlFor={periodId} className="block">{copy.period}</label><select id={periodId} value={period} required onChange={event => setPeriod(event.target.value)} className="mt-1 block rounded border bg-white p-2 text-[#35242b]"><option value="">—</option>{closedPeriods.map(value => <option key={value} value={value}>{value}</option>)}</select></div>
      <Button type="submit" disabled={busy || !period || !closedPeriods.length}>{copy.prepare}</Button>
      {!closedPeriods.length ? <p className="text-sm">{copy.noPeriods}</p> : null}
    </form> : null}
    {loaded && !drafts.length ? <p className="mt-3 text-sm">{copy.noDrafts}</p> : null}
    {drafts.map(draft => <article key={draft.id} className="mt-4 rounded border bg-white p-3">
      <h4 className="font-semibold">{draft.period} · {copy.blocked}</h4>
      <p className="mt-2 break-all text-xs">{copy.reference}: {draft.reference}</p>
      <p className="mt-2 text-sm">{copy.units}: {businessNumber(draft.completedUnits, locale)} · {copy.subtotal}: {businessMoney(Number(draft.subtotalPaise), locale)}</p>
      <p className="mt-2 text-sm">{copy.tax}</p><Button type="button" variant="outline" className="mt-3" onClick={() => download(draft)}>{copy.download}</Button>
    </article>)}
    {notice ? <p role="status" aria-live="polite" className="mt-3 rounded border p-3 text-sm">{copy[notice]}</p> : null}
    <Button type="button" variant="outline" disabled={busy} className="mt-3" onClick={() => void refresh()}>{copy.refresh}</Button>
  </section>;
}
