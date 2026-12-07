import Link from "next/link";
import { pujaEducationalReferences } from "@/lib/puja/educational-reference";

export function PujaEducationalReference() {
  return <section lang="en" aria-labelledby="puja-traditions-reference" className="mt-10 rounded-3xl border border-[#dec5a5] bg-[#fffcf8] p-6 text-[#36252d] md:p-8">
    <h2 id="puja-traditions-reference" className="font-cinzel text-2xl font-bold">Understanding Puja and festival traditions</h2>
    <p className="mt-3 max-w-4xl text-sm leading-7 text-[#68565a]">A festival name, a ritual and an available ceremony slot answer different questions. Use these short guides to understand the tradition before checking a local date or making arrangements.</p>
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      {pujaEducationalReferences.map(reference => <article id={reference.id} key={reference.slug} className="scroll-mt-24 rounded-2xl border border-[#e9d0b0] p-5 target:bg-amber-50">
        <h3 className="font-cinzel text-xl font-bold text-[#412834]">{reference.heading}</h3>
        <p className="mt-3 text-sm leading-7 text-[#503942]">{reference.answer}</p>
        {reference.paragraphs.map(paragraph => <p key={paragraph} className="mt-3 text-sm leading-7 text-[#68565a]">{paragraph}</p>)}
        <ul aria-label={`${reference.heading} sources`} className="mt-4 space-y-2 text-sm">
          {reference.sources.map(source => <li key={source.href}><a href={source.href} className="font-semibold text-[#83303f] underline underline-offset-4" target="_blank" rel="noopener noreferrer">{source.label}</a></li>)}
        </ul>
      </article>)}
    </div>
    <Link href="/panchang" className="mt-5 inline-block text-sm font-semibold text-[#83303f] underline underline-offset-4">Check a Panchang for your location</Link>
  </section>;
}
