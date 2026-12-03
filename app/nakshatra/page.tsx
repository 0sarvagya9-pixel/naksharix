import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/section";
import { Card, CardContent } from "@/components/ui/card";
import { nakshatraDirectory } from "@/lib/nakshatra/directory";
import { seo } from "@/lib/seo";

export const metadata: Metadata = seo({
  title: "27 Nakshatra Pages - Naksharix",
  description: "Look up each lunar mansion by its English or Hindi name and find its four pada boundaries and starting Vimshottari lord.",
  path: "/nakshatra",
  keywords: ["Nakshatra", "27 Nakshatra"]
});

export default function NakshatraIndexPage() {
  return (
    <div className="star-field">
      <Section>
        <h1 className="font-cinzel text-4xl font-black">27 Nakshatra Pages</h1>
        <p className="mt-4 max-w-3xl naksh-muted-text">Choose the name from your birth chart to find its sidereal boundaries and all four padas.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {nakshatraDirectory.map(({slug, name, hindi, padas, lord}) => (
            <Link key={slug} href={`/nakshatra/${slug}`}>
              <Card className="h-full border-[#D4AF37]/20 bg-[#061D3C]/75 transition hover:border-[#D4AF37]/55">
                <CardContent className="p-5">
                  <h2 className="font-cinzel text-xl font-bold">{name} · <span lang="hi">{hindi}</span></h2>
                  <p className="mt-2 text-sm naksh-muted-text">
                    {padas[0].sign} {padas[0].start} to {padas[3].sign} {padas[3].end}. Starting Dasha lord: {lord}.
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </Section>
    </div>
  );
}
