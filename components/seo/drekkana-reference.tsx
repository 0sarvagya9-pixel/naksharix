import { drekkanaReference as reference } from "@/lib/astrology/drekkana-reference";

export function DrekkanaReference() {
  return <section id={reference.id} lang="en" aria-labelledby="drekkana-heading" className="mt-10 scroll-mt-24 rounded-2xl border border-[#e4bf86] nx-surface-panel p-6 target:bg-amber-50">
    <p className="text-xs font-bold uppercase tracking-[0.2em] nx-accent-copy">Further reading · divisional charts</p>
    <h2 id="drekkana-heading" className="mt-2 font-cinzel text-2xl font-black text-[#422a31]">{reference.heading}</h2>
    <p className="mt-3 text-sm leading-7 nx-muted-copy">{reference.answer}</p>
    {reference.paragraphs.map(paragraph => <p key={paragraph} className="mt-3 text-sm leading-7 nx-muted-copy">{paragraph}</p>)}
    <div className="mt-5 overflow-x-auto">
      <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
        <caption className="mb-3 text-left font-semibold text-[#422a31]">Example: the three Drekkana divisions of Leo</caption>
        <thead><tr className="border-b border-[#e4bf86] text-[#422a31]">
          <th scope="col" className="p-3">Longitude within Leo</th><th scope="col" className="p-3">D3 sign</th><th scope="col" className="p-3">Counting rule</th>
        </tr></thead>
        <tbody>{reference.example.map(row => <tr key={row.interval} className="border-b border-[#e4bf86]/50 nx-muted-copy">
          <th scope="row" className="p-3 font-medium">{row.interval}</th><td className="p-3">{row.sign}</td><td className="p-3">{row.relationship}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className="mt-3 text-sm leading-7 nx-muted-copy">Each interval includes its start and excludes its end. At 30°, the next natal sign begins. This is a method example; personalized D3 chart output is not currently available here.</p>
    <ul aria-label="Drekkana sources" className="mt-4 space-y-2 text-sm">
      {reference.sources.map(source => <li key={source.href}><a href={source.href} className="font-semibold text-[#83303f] underline underline-offset-4" target="_blank" rel="noopener noreferrer">{source.label}</a></li>)}
    </ul>
  </section>;
}
