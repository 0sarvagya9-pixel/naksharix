import { RashiExercise } from "@/components/seo/rashi-exercise";
import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/section";
import { ReferenceCitation } from "@/components/seo/reference-citation";
import { seo } from "@/lib/seo";
import { env } from "@/lib/env";
import { canonicalSeoOrigin } from "@/lib/seo-origin";
import { csvPath, rashis, referencePath } from "@/lib/rashi-reference";

export const metadata: Metadata = seo({
  title: "12 Rashi Names in Hindi and English | Zodiac Sign Chart",
  description: "Match Mesha to Aries and all 12 rashis to their English names. Compare Hindi spellings, elements and degree ranges or download the free CSV table.",
  path: "/zodiac"
});

export default function ZodiacPage() {
  const url = new URL(referencePath, canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL)).href;
  return (
    <div className="star-field" lang="en">
      <Section>
        <div id="rashi-reference" className="mx-auto max-w-4xl scroll-mt-32 rounded-2xl border border-[#dfcdad] nx-surface-panel p-4 nx-copy sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] nx-accent-copy">Zodiac sign reference</p>
          <h1 className="mt-3 font-cinzel text-3xl font-bold sm:text-4xl">12 Rashi names in Hindi and English</h1>
          <p className="mt-4 leading-7">Find the name printed in a Kundli, then open a sign for a worked chart example. Spellings vary across languages. Kumbh and Kumbha both refer to Aquarius.</p>
          <p lang="hi" className="mt-2 leading-7">कुंडली में लिखी राशि का अंग्रेज़ी नाम, क्रम और अंश देखें। उदाहरण के लिए, तुला को अंग्रेज़ी में Libra कहते हैं।</p>
          <div className="my-5 flex flex-wrap items-center gap-4">
            <a className="mr-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4" lang="hi" href="/guides/rashi-practice-hi.pdf" download>राशि पहचानने का अभ्यास और उत्तर (PDF)</a>
            <a href={csvPath} download className="inline-flex min-h-11 items-center rounded-lg bg-[#722b3e] px-4 py-2 font-semibold text-white">Download CSV</a>
            <Link className="font-semibold underline underline-offset-4" href="/free-calculators/moon-sign-calculator">Find your Moon sign</Link>
          </div>
          <table className="w-full border-collapse text-left text-xs sm:text-base">
            <caption className="pb-3 text-left text-sm">Sign order and longitude, measured from the start of Aries</caption>
            <thead className="nx-subtle-surface">
              <tr>{["Sign","Rashi","Degrees","Element"].map((s,i)=><th className={i===3?"hidden p-3 sm:table-cell":"px-1 py-3 sm:px-3"} key={s} scope="col">{s}</th>)}</tr>
            </thead>
            <tbody>
              {rashis.map(r=>(
                <tr key={r.slug} className="border-b border-[#e4d6c0]">
                  <th scope="row" className="px-1 py-1 font-medium sm:px-3">
                    <span className="hidden tabular-nums nx-muted-copy sm:inline-block sm:w-7">{r.number}</span>
                    <Link href={"/zodiac/"+r.slug} className="inline-flex min-h-11 items-center font-semibold nx-accent-copy underline underline-offset-4">{r.english}</Link>
                  </th>
                  <td className="px-1 py-2 sm:px-3"><span lang="hi" className="block sm:mr-2 sm:inline">{r.hindi}</span>{r.name}</td>
                  <td className="whitespace-nowrap px-1 tabular-nums sm:px-3">{r.start}°–{r.end}°</td>
                  <td className="hidden px-3 sm:table-cell">{r.element}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2 className="mt-6 text-xl font-bold">How to read a degree range</h2>
          <p className="mt-2 leading-7">The circle is divided into twelve 30° signs. Each row includes its starting value and ends just before the next row. At 47°, subtract 30° to read 17° in Taurus. At exactly 60°, Gemini begins. At 360° the sequence returns to Aries.</p>
          <p className="mt-3 leading-7">Use longitudes from the same zodiac system throughout. A sidereal Kundli and a tropical chart use different starting points. A birth date alone cannot identify the rising sign.</p>
          <p className="mt-4 text-sm"><Link className="underline" href="/blog/lagna-vs-rashi">Compare Lagna and Janma Rashi</Link> · <Link className="underline" href="/nakshatra">Explore Nakshatras</Link> · <Link className="underline" href="/horoscope">Read a horoscope</Link></p>
          <RashiExercise signs={rashis.map(({english, hindi})=>({english, hindi}))} />
          <ReferenceCitation citation={"Naksharix. “12 Rashi names in Hindi and English.” "+url} />
        </div>
      </Section>
    </div>
  );
}
