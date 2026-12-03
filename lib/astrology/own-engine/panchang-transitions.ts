import type { panchangLunarFields } from "./panchang-lunar";

type LunarFields = ReturnType<typeof panchangLunarFields>;
const limbs = ["tithi", "nakshatra", "yoga", "karana"] as const;
export type PanchangTransition = {
  limb: typeof limbs[number];
  from: string;
  to: string;
  endsAtUtc: string;
  endsLocal: string;
};

/** End of each limb present at the supplied instant. For these geocentric lunar
 * divisions a three-hour step is shorter than the fastest six-degree Karana.
 * Compare labels, including across the 360°/0° boundary, then bisect in UTC. */
export function nextPanchangTransitions(
  instant: Date,
  current: LunarFields,
  lunarAt: (date: Date) => LunarFields,
  localLabel: (date: Date) => string
): PanchangTransition[] {
  const start = instant.getTime();
  const step = 3 * 3_600_000;
  const cache = new Map<number, LunarFields>([[start, current]]);
  const at = (ms: number) => {
    let sample = cache.get(ms);
    if (!sample) {
      sample = lunarAt(new Date(ms));
      cache.set(ms, sample);
    }
    return sample;
  };
  const transitions: PanchangTransition[] = [];
  for (const limb of limbs) {
    for (let hi = start + step; hi <= start + 48 * 3_600_000; hi += step) {
      if (at(hi)[limb] === current[limb]) continue;
      let lo = hi - step;
      while (hi - lo > 1000) {
        const mid = Math.floor((lo + hi) / 2);
        if (at(mid)[limb] === current[limb]) lo = mid;
        else hi = mid;
      }
      const end = new Date(hi);
      transitions.push({limb, from: current[limb], to: at(hi)[limb],
        endsAtUtc: end.toISOString(), endsLocal: localLabel(end)});
      break;
    }
  }
  return transitions;
}
