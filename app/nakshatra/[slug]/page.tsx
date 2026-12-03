import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShatabhishaGuide } from "@/components/seo/shatabhisha-guide";
import { Section } from "@/components/section";
import { nakshatraDirectory } from "@/lib/nakshatra/directory";
import { shatabhishaSlug } from "@/lib/nakshatra/shatabhisha-guide";
import { seo } from "@/lib/seo";

export const dynamicParams = false;

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return nakshatraDirectory.map(({slug}) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const guide = nakshatraDirectory.find(row => row.slug === slug);
  if (!guide) return {};
  const { name, padas, lord } = guide;
  return { ...seo({
    title: slug === shatabhishaSlug ? "Shatabhisha Nakshatra: Aquarius Range and Four Padas" : `${name} Nakshatra Padas and Sidereal Degrees`,
    description: slug === shatabhishaSlug
      ? "See Shatabhisha’s sidereal Aquarius range, exact boundaries for its four padas, and how to check your result with birth details."
      : `Look up the four ${name} padas from ${padas[0].sign} ${padas[0].start} to ${padas[3].sign} ${padas[3].end} and the starting Vimshottari lord, ${lord}.`,
    path: `/nakshatra/${slug}`,
    keywords: [`${name} Nakshatra`, "Nakshatra Meaning"]
  }), robots: { index: false, follow: true } };
}

export default async function NakshatraPage({ params }: { params: Params }) {
  const { slug } = await params;
  const guide = nakshatraDirectory.find(row => row.slug === slug);
  if (!guide) notFound();
  if (slug === shatabhishaSlug) return <ShatabhishaGuide />;
  const first = guide.padas[0], last = guide.padas[3];
  return (
    <div className="star-field">
      <Section>
        <h1 className="font-cinzel text-4xl font-black">{guide.name} Nakshatra</h1>
        <p className="mt-4 max-w-3xl text-lg leading-8">
          {guide.name} (<span lang="hi">{guide.hindi}</span>) starts at {first.start} in {first.sign} and
          ends at {last.end} in {last.sign} in the sidereal zodiac.
          {guide.aliases.length > 0 && <> Other spellings used in the chart reference include {guide.aliases.join(", ")}.</>}
        </p>
        <h2 className="mt-8 text-2xl font-bold">The four {guide.name} padas</h2>
        <p className="my-3">Find the Moon’s sign and degree in your sidereal chart, then look up its quarter below.
          Each range includes its starting degree. At the exact end, move to the next quarter.</p>
        <table className="w-full max-w-2xl text-left">
          <caption className="sr-only">{guide.name} pada boundaries within each sign</caption>
          <thead><tr>{["Pada","Moon sign","Start","End"].map(label => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
          <tbody>{guide.padas.map(row => <tr key={row.number} className="border-t">
            <th scope="row" className="p-2">{row.number}</th><td className="p-2">{row.sign}</td>
            <td className="p-2">{row.start}</td><td className="p-2">{row.end}</td>
          </tr>)}</tbody>
        </table>
        <h2 className="mt-8 text-2xl font-bold">{guide.name} and the first Vimshottari period</h2>
        <p className="mt-3 max-w-3xl">When the natal Moon falls in {guide.name}, the Vimshottari sequence starts with {guide.lord}.
          The amount of that period remaining at birth depends on the Moon’s exact position within the mansion.</p>
        <nav aria-label="Related chart tools" className="mt-6 flex flex-wrap gap-5 underline">
          <Link href="/free-calculators/nakshatra-calculator">Calculate your birth Nakshatra</Link>
          <Link href="/blog/vimshottari-dasha-timeline">Read the Vimshottari Dasha timeline</Link>
          <Link href="/nakshatra">All 27 Nakshatras</Link>
        </nav>
      </Section>
    </div>
  );
}
