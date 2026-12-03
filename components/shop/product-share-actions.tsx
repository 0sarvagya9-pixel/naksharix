"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { storefrontCopy } from "@/lib/shop/storefront-copy";

type Props = { name: string; productUrl: string; kind?: "product" | "report"; locale?:Locale };

/** No customer contact list, tracker, external script or paid service.
 * A buyer chooses whom to share the direct product URL with. */
export function ProductShareActions({ name, productUrl, kind = "product",locale="en" }: Props) {
  const copy=storefrontCopy[locale];
  const isReport=kind==="report";
  const title=isReport?"Share this report":copy.shareTitle;
  const [feedback, setFeedback] = useState("");
  const text = kind === "report" ? `Explore ${name} on NAKSHARIX. Check the report contents and current one-time fee before choosing: ${productUrl}` : `${copy.shareIntro} ${name} — NAKSHARIX. ${copy.sharePrice} ${productUrl}`;
  const whatsapp = "https://wa.me/?text=" + encodeURIComponent(text);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(productUrl);
      setFeedback(isReport ? "Report link copied." : copy.copied);
    } catch {
      setFeedback(isReport ? storefrontCopy.en.copyError : copy.copyError);
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-[#ddc19b] nx-surface-panel p-4" aria-label={title}>
      <h2 className="font-cinzel text-lg font-bold nx-accent-copy">{title}</h2>
      <p className="mt-1 text-xs leading-5 nx-muted-copy">
        {kind === "report" ? "Share only the public report information page. Your private details and report results are not included." : copy.shareNote}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={locale==="en"||isReport?`Share ${name} on WhatsApp`:`${copy.shareWhatsapp}: ${name}`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#156a45] px-4 py-3 text-sm font-bold text-white hover:bg-[#0c5232]"
        >
          <MessageCircle size={18} aria-hidden="true" /> {isReport?storefrontCopy.en.shareWhatsapp:copy.shareWhatsapp}
        </a>
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#d6b58a] bg-white px-4 py-3 text-sm font-bold text-[#702d3d] hover:bg-[#fff3de]"
        >
          {feedback === copy.copied || feedback === "Report link copied." ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
          {isReport?"Copy report link":copy.copyLink}
        </button>
      </div>
      <p role="status" aria-live="polite" className="mt-2 text-xs nx-muted-copy">{feedback}</p>
    </section>
  );
}
