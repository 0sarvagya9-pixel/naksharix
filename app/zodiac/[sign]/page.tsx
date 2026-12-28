import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/section";
import { rashis, referencePath } from "@/lib/rashi-reference";
import { seo } from "@/lib/seo";

type PageProps = { params: Promise<{ sign: string }> };

export function generateStaticParams() {
  return rashis.map(r => ({ sign:r.slug }));
}

async function findSign(params: PageProps["params"]) {
  const {sign} = await params;
  return rashis.find(r=>r.slug===sign) ?? notFound();
}

export async function generateMetadata({params}:PageProps): Promise<Metadata> {
  const r = await findSign(params);
  return seo({
    title: r.english+" ("+r.name+" Rashi) | Sign Number, Element and Degrees",
    description: "Find "+r.english+" ("+r.hindi+") in a Kundli. See how "+r.name+" spans "+r.start+"° to "+r.end+"°, read a worked example and compare it with the opposite sign.",
    path: "/zodiac/"+r.slug
  });
}

export default async function ZodiacSignPage({params}:PageProps) {
  const r = await findSign(params);
  const opposite = rashis[(r.number - 1 + 6) % 12];
  return (
    <div className="star-field" lang="en">
      <Section>
        <article className="mx-auto max-w-3xl rounded-2xl border border-[#dfcdad] bg-[#fffaf2] p-5 text-[#3e2626] sm:p-8">
          <Link href={referencePath} className="text-sm font-semibold underline underline-offset-4">All 12 Rashi names</Link>
          <h1 className="mt-5 font-cinzel text-3xl font-bold sm:text-4xl">{r.english} · {r.name} Rashi <span lang="hi">({r.hindi})</span></h1>
          <dl className="my-6 grid grid-cols-3 gap-2 rounded-xl bg-[#f4e8d4] p-3 text-center text-sm sm:p-5">
            {[["Sign number", r.number], ["Element",r.element], ["Longitude",r.start+"°–"+r.end+"°"]].map(([label,value])=>(
              <div key={label}><dt>{label}</dt><dd className="mt-1 font-semibold text-[#722b3e] sm:text-lg">{value}</dd></div>
            ))}
          </dl>
          <h2 className="text-xl font-bold">Reading {r.name} in a birth chart</h2>
          <p className="mt-2 leading-7">{r.example}</p>
          <p className="mt-3 leading-7">For {r.english}, use positions from {r.start}° up to, but excluding, {r.end}°. Measure from the beginning of Aries in the same zodiac system as your chart.</p>
          <h2 className="mt-6 text-xl font-bold">Which sign is opposite {r.english}?</h2>
          <p className="mt-2 leading-7"><Link className="font-semibold underline" href={"/zodiac/"+opposite.slug}>{opposite.english} ({opposite.name})</Link> is six signs away. The point at 10° in {r.english} has a longitude of {r.start+10}°. Its opposite is {opposite.start+10}°, or 10° in {opposite.english}.</p>
          <p className="mt-4 text-sm"><Link href="/blog/lagna-vs-rashi" className="underline">How a rising sign differs from a Moon sign</Link></p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild><Link href={"/horoscope/"+r.slug}>Read the {r.english} horoscope</Link></Button>
            <Button variant="outline" asChild><Link href="/kundli">Generate Kundli</Link></Button>
          </div>
        </article>
      </Section>
    </div>
  );
}
