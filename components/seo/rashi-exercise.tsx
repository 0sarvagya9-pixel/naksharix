"use client";
import { useState } from "react";
import { signPosition } from "@/lib/rashi-exercise";

export function RashiExercise({ signs }: { signs: {english: string; hindi: string}[] }) {
  const [degrees, setDegrees] = useState("59");
  const [minutes, setMinutes] = useState("59");
  const result = signPosition(degrees, minutes);
  const sign = result && signs[result.index];
  const field = "mt-1 block min-h-11 w-full rounded-lg border border-[#987455] nx-surface-panel nx-copy px-3 text-base tabular-nums";
  return <section id="rashi-practice" aria-labelledby="rashi-try" className="mt-6 scroll-mt-28 rounded-xl border border-[#dfcdad] nx-subtle-surface p-4 sm:p-5">
    <h2 id="rashi-try" className="text-xl font-bold">Which sign contains this longitude?</h2>
    <p className="mt-2 leading-7">Enter the position from your chart in degrees and arcminutes. Try the two sides of a sign boundary.</p>
    <p lang="hi" className="mt-1 text-sm leading-6">कुंडली में दी गई स्थिति डालें। 59°59′ और 60°00′ का अंतर देखें।</p>
    <div className="my-3 grid max-w-sm grid-cols-2 gap-3 text-sm">
      <label>Degrees · <span lang="hi">अंश</span>
        <input id="rashi-degrees" inputMode="numeric" autoComplete="off" className={field} value={degrees} onChange={e=>setDegrees(e.target.value)} />
      </label>
      <label>Arcminutes · <span lang="hi">कला</span>
        <input id="rashi-minutes" inputMode="numeric" autoComplete="off" className={field} value={minutes} onChange={e=>setMinutes(e.target.value)} />
      </label>
    </div>
    <output htmlFor="rashi-degrees rashi-minutes" aria-live="polite" className="block font-semibold nx-accent-copy">
      {result && sign ? <>{sign.english} · <span lang="hi">{sign.hindi}</span> · {result.degrees}°{String(result.minutes).padStart(2,"0")}′</> :
        <>Use whole degrees 0–359 and minutes 0–59, or 360°00′. <span lang="hi">पूर्ण अंक भरें।</span></>}
    </output>
    <div className="mt-2 flex flex-wrap gap-3">
      {[[59,59],[60,0],[360,0]].map(([d,m])=><button key={d} type="button" className="min-h-11 rounded-lg border border-[#987455] px-3 tabular-nums nx-surface-panel nx-copy hover:underline" onClick={()=>{setDegrees(String(d));setMinutes(String(m));}}>{d}°{String(m).padStart(2,"0")}′</button>)}
    </div>
  </section>;
}
