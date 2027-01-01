import Link from "next/link";
import { getManualReport } from "@/lib/manual-catalogue";
import { getManualReportCheckout } from "@/lib/reports/checkout-catalogue";
import { readingGuide, type guides } from "@/lib/reports/reading-guides";
import type { Locale } from "@/lib/i18n";

const linkStyle = "nx-accent-copy font-semibold underline underline-offset-4";
const index = (locale: Locale) => locale === "hi" ? 1 : locale === "hinglish" ? 2 : 0;

function ComparisonLinks({ ids, locale }: { ids: readonly string[]; locale: Locale }) {
  const links = ids.map(id => {
    const item = getManualReport(id);
    const pricing = getManualReportCheckout(id);
    if (!item || !pricing) return null;
    return <li key={id}>
      <Link className={linkStyle} href={`/reports/${item.slug}`}>{item.name[locale]}</Link>
      <span className="nx-copy ml-2 whitespace-nowrap text-sm">{pricing.price}</span>
    </li>;
  });
  if (!links.some(Boolean)) return null;
  return <div className="mt-4 border-t border-[#dfcfba] pt-3">
    <p className="nx-copy text-sm font-semibold">{["Compare optional paid reports", "वैकल्पिक सशुल्क रिपोर्ट की तुलना करें", "Optional paid reports compare karein"][index(locale)]}</p>
    <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm leading-6">{links}</ul>
  </div>;
}

export function ReportReadingGuide({ slug, locale }: { slug: string; locale: Locale }) {
  const guide = readingGuide(slug);
  if (!guide) return null;
  const i = index(locale);
  return <section aria-labelledby="guide-question" className="mt-8 rounded-2xl border border-[#e2d2bc] nx-surface-panel p-5 nx-copy sm:p-7">
    <p className="text-sm font-semibold nx-accent-copy">{["Illustrative example", "समझने के लिए उदाहरण", "Samajhne ke liye example"][i]}</p>
    <h2 id="guide-question" className="nx-copy mt-2 text-xl font-bold">{guide.question[i]}</h2>
    <p className="nx-copy mb-3 mt-2 max-w-3xl leading-7">{guide.example[i]}</p>
    <Link href={guide.free[0]} className={linkStyle}>{guide.free[1][i]}</Link>
    <ComparisonLinks ids={guide.related} locale={locale} />
  </section>;
}

export function CompareReports({ ids, children }: { ids: readonly (keyof typeof guides)[]; children: React.ReactNode }) {
  return <aside lang="en" className="mx-auto my-6 max-w-5xl rounded-xl border border-[#dbcbb5] nx-surface-panel p-5 leading-7 nx-copy">
    {children}
    <ComparisonLinks ids={ids} locale="en" />
  </aside>;
}
