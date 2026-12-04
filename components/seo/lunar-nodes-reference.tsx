import { lunarNodeReferences } from "@/lib/astrology/lunar-nodes-reference";

export function LunarNodesReference() {
  return <section lang="en" dir="ltr" aria-labelledby="lunar-node-reference" className="space-y-4 rounded-xl border border-[#dca956]/25 bg-[#0a1224] p-6 text-slate-300">
    <h2 id="lunar-node-reference" className="font-cinzel text-2xl font-bold text-white">Reading Rahu and Ketu in the transit table</h2>
    <p className="max-w-3xl leading-7">The Moon&apos;s orbit is tilted relative to the ecliptic.
      Its two crossing points are called lunar nodes. Rahu and Ketu are names used here for those calculated points;
      they have no physical bodies. Their zodiac positions can be listed alongside the planets.</p>
    <div className="grid gap-4 md:grid-cols-2">
      {Object.values(lunarNodeReferences).map(node => <section key={node.id} id={node.id}
        className="scroll-mt-24 rounded-lg border border-[#dca956]/20 p-4 target:ring-2 target:ring-[#dca956]">
        <h3 className="text-lg font-semibold text-white">{node.heading}</h3>
        <p className="mt-2 leading-7">{node.answer}</p>
      </section>)}
    </div>
    <p className="max-w-3xl leading-7">The longitude column gives a position on the zodiac circle.
      Node positions help describe orbital alignment; an eclipse additionally depends on the alignment of the Sun, Earth and Moon.
      A transit position alone is not an eclipse date or a local eclipse visibility calculation.</p>
    <a className="inline-block text-[#f3d382] underline underline-offset-4"
      href="https://eclipse.gsfc.nasa.gov/help/moonorbit.html">Lunar orbit and node definitions — NASA Goddard</a>
  </section>;
}
