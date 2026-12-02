"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Eye, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RazorpayCheckoutButton } from "@/components/razorpay-checkout-button";
import { secureFetch } from "@/lib/security/csrf";
import { useLanguage } from "@/components/language-provider";
import type { Locale } from "@/lib/i18n";
import { savedKundliActionCopy } from "@/lib/kundli/download-copy";

export function SavedKundliReportActions({
  report,
  reportId,
  language,
  showView = true,
  isUnlocked = false,
  paymentReviewRequired = false
}: {
  report: unknown;
  reportId: string;
  language: Locale;
  showView?: boolean;
  isUnlocked?: boolean;
  paymentReviewRequired?: boolean;
}) {
  const { locale, tr } = useLanguage();
  const labels = savedKundliActionCopy(locale);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<"download" | "delete" | null>(null);

  async function downloadPdf() {
    setLoading(true);
    setError(null);
    try {
      const response = await secureFetch("/api/kundli/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isUnlocked ? {savedReportId:reportId,language,pdfType:"PREMIUM"} : {report,language,pdfType:"FREE"})
      });
      if (!response.ok) throw new Error("PDF download failed");
      const blob = await response.blob();
      if (!blob.size) throw new Error("PDF download failed");
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = isUnlocked ? "naksharix-premium-kundli-report.pdf" : "naksharix-free-kundli-report.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("download");
    } finally {
      setLoading(false);
    }
  }

  async function deleteReport() {
    if (!window.confirm(labels.confirmDelete)) return;
    setDeleting(true);
    setError(null);
    try {
      const response = await secureFetch("/api/kundli", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId })
      });
      if (!response.ok) throw new Error("Saved report deletion failed");
      if (showView === false) {
        router.push("/saved-reports");
      } else {
        router.refresh();
      }
    } catch {
      setError("delete");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {showView ? (
          <Button asChild size="sm" variant="outline">
            <Link href={`/kundli/report/${reportId}`}><Eye className="h-4 w-4" />{tr("viewReport")}</Link>
          </Button>
        ) : null}
        <Button size="sm" onClick={downloadPdf} disabled={loading}>
          <Download className="h-4 w-4" />{loading ? tr("preparingPdf") : (isUnlocked ? labels.downloadPremium : tr("downloadFreePdf"))}
        </Button>
        {isUnlocked ? (
          <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-3 text-xs font-bold uppercase tracking-[0.12em] text-[#FFD700]">
            {labels.premiumActive}
          </span>
        ) : paymentReviewRequired ? (
          <Link href="/dashboard" className="text-sm font-semibold underline">{labels.paymentReview}</Link>
        ) : (
          <RazorpayCheckoutButton
            payload={{ purpose: "KUNDLI_REPORT", reportId: "kundli-pro", savedReportId: reportId }}
            label={labels.unlockPremium}
            variant="default"
          />
        )}
        <Button size="sm" variant="destructive" onClick={deleteReport} disabled={deleting}>
          <Trash2 className="h-4 w-4" />{deleting ? labels.deleting : labels.delete}
        </Button>
      </div>
      {error ? <p role="alert" className="text-xs text-destructive">{error === "download" ? tr("pdfDownloadFailed") : labels.deleteFailed}</p> : null}
    </div>
  );
}
