"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play, Sparkles } from "lucide-react";

interface ZodiacNode {
  id: string;
  english: string;
  sanskrit: string;
  symbol: string;
  element: "Fire" | "Earth" | "Air" | "Water";
  ruler: string;
  dates: string;
  insight: string;
  leftPct: string;
  topPct: string;
}

const RAW_SIGNS: Array<Omit<ZodiacNode, "leftPct" | "topPct">> = [
  { id: "aries", english: "Aries", sanskrit: "Mesha", symbol: "♈", element: "Fire", ruler: "Mangala (Mars)", dates: "Apr 14 – May 14", insight: "Bold starter energy driven by courage, quick initiatives, and fresh beginnings." },
  { id: "taurus", english: "Taurus", sanskrit: "Vrishabha", symbol: "♉", element: "Earth", ruler: "Shukra (Venus)", dates: "May 15 – Jun 14", insight: "Grounded steadiness attuned to harmony, devotion, and lasting craft." },
  { id: "gemini", english: "Gemini", sanskrit: "Mithuna", symbol: "♊", element: "Air", ruler: "Budha (Mercury)", dates: "Jun 15 – Jul 15", insight: "Curious intellect connecting ideas, dialogue, and adaptive learning." },
  { id: "cancer", english: "Cancer", sanskrit: "Karka", symbol: "♋", element: "Water", ruler: "Chandra (Moon)", dates: "Jul 16 – Aug 16", insight: "Nurturing intuition guided by emotional depth, home, and memory." },
  { id: "leo", english: "Leo", sanskrit: "Simha", symbol: "♌", element: "Fire", ruler: "Surya (Sun)", dates: "Aug 17 – Sep 16", insight: "Radiant self-expression anchored in dignity, warmth, and leadership." },
  { id: "virgo", english: "Virgo", sanskrit: "Kanya", symbol: "♍", element: "Earth", ruler: "Budha (Mercury)", dates: "Sep 17 – Oct 16", insight: "Precision and thoughtful service balancing detail with practical care." },
  { id: "libra", english: "Libra", sanskrit: "Tula", symbol: "♎", element: "Air", ruler: "Shukra (Venus)", dates: "Oct 17 – Nov 15", insight: "Poised diplomacy seeking fairness, partnership, and aesthetic balance." },
  { id: "scorpio", english: "Scorpio", sanskrit: "Vrishchika", symbol: "♏", element: "Water", ruler: "Mangala (Mars)", dates: "Nov 16 – Dec 15", insight: "Quiet resilience exploring inner truth, transformation, and focus." },
  { id: "sagittarius", english: "Sagittarius", sanskrit: "Dhanu", symbol: "♐", element: "Fire", ruler: "Guru (Jupiter)", dates: "Dec 16 – Jan 13", insight: "Expansive curiosity drawn toward wisdom, dharma, and distant horizons." },
  { id: "capricorn", english: "Capricorn", sanskrit: "Makara", symbol: "♑", element: "Earth", ruler: "Shani (Saturn)", dates: "Jan 14 – Feb 12", insight: "Patient discipline building enduring foundations step by step." },
  { id: "aquarius", english: "Aquarius", sanskrit: "Kumbha", symbol: "♒", element: "Air", ruler: "Shani (Saturn)", dates: "Feb 13 – Mar 13", insight: "Inventive clarity focused on community progress and original thought." },
  { id: "pisces", english: "Pisces", sanskrit: "Meena", symbol: "♓", element: "Water", ruler: "Guru (Jupiter)", dates: "Mar 14 – Apr 13", insight: "Gentle imagination bridging compassion, dreams, and contemplative calm." },
];

const ZODIAC_NODES: ZodiacNode[] = RAW_SIGNS.map((sign, index) => {
  const angleRad = ((-90 + index * 30) * Math.PI) / 180;
  return {
    ...sign,
    leftPct: `${(50 + 41.5 * Math.cos(angleRad)).toFixed(2)}%`,
    topPct: `${(50 + 41.5 * Math.sin(angleRad)).toFixed(2)}%`,
  };
});

export function InteractiveZodiacOrrery() {
  const [selectedId, setSelectedId] = useState<string>("aries");
  const [paused, setPaused] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    setHydrated(true);
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) setPaused(true);
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setPaused(true);
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const selected = ZODIAC_NODES.find((node) => node.id === selectedId) ?? ZODIAC_NODES[0];

  return (
    <section
      aria-labelledby="nx-orrery-heading"
      className="nx-orrery-section nx-cosmic-reveal"
      data-testid="interactive-zodiac-orrery"
      data-hydrated={hydrated ? "true" : "false"}
    >
      <div className="nx-orrery-shell">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#7a1526]">
              Interactive Sky Map · 12 Rashis &amp; Planetary Orbits
            </p>
            <h2
              id="nx-orrery-heading"
              className="mt-1 font-serif text-2xl font-bold text-[#14233a] sm:text-3xl"
            >
              Explore the Vedic Zodiac Wheel
            </h2>
          </div>
          <button
            type="button"
            className="nx-orrery-toggle inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#14233a]/25 bg-[#14233a] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#1e3354]"
            aria-pressed={paused}
            onClick={() => setPaused((prev) => !prev)}
          >
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            <span>{paused ? "Play Orbits" : "Pause Orbits"}</span>
          </button>
        </div>

        <div className="nx-orrery-grid">
          <div
            className={`nx-orrery-stage ${paused ? "nx-celestial-paused" : ""}`}
            aria-label="Interactive 12-sign Vedic zodiac wheel and orbiting planets"
          >
            <svg
              viewBox="0 0 400 400"
              aria-hidden="true"
              className="h-full w-full drop-shadow-[0_14px_30px_rgba(20,35,58,0.18)]"
            >
              <defs>
                <radialGradient id="nxOrrerySky" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#1d3252" />
                  <stop offset="72%" stopColor="#101d33" />
                  <stop offset="100%" stopColor="#091221" />
                </radialGradient>
                <radialGradient id="nxSunGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ffe79e" />
                  <stop offset="55%" stopColor="#e5a93b" />
                  <stop offset="100%" stopColor="#b76c1f" />
                </radialGradient>
              </defs>

              <circle cx="200" cy="200" r="192" fill="url(#nxOrrerySky)" stroke="#c89347" strokeWidth="2" />
              <circle cx="200" cy="200" r="142" fill="none" stroke="rgba(232,191,120,0.34)" strokeWidth="1" strokeDasharray="3 5" />

              {/* Outer Jupiter / Saturn orbit */}
              <g className="nx-orbit-spin-slow" style={{ transformOrigin: "200px 200px" }}>
                <circle cx="200" cy="200" r="112" fill="none" stroke="rgba(232,191,120,0.38)" strokeWidth="1.2" />
                <circle cx="200" cy="88" r="6" fill="#f3c778" />
                <circle cx="200" cy="312" r="5" fill="#9fb8e8" />
              </g>

              {/* Middle Mars / Venus orbit */}
              <g className="nx-orbit-spin-med" style={{ transformOrigin: "200px 200px" }}>
                <circle cx="200" cy="200" r="78" fill="none" stroke="rgba(255,220,164,0.42)" strokeWidth="1.2" />
                <circle cx="278" cy="200" r="5.5" fill="#e97964" />
                <circle cx="122" cy="200" r="4.8" fill="#ffe6c7" />
              </g>

              {/* Inner Moon / Mercury orbit */}
              <g className="nx-orbit-spin-fast" style={{ transformOrigin: "200px 200px" }}>
                <circle cx="200" cy="200" r="46" fill="none" stroke="rgba(255,240,214,0.48)" strokeWidth="1.1" strokeDasharray="2 4" />
                <circle cx="200" cy="154" r="4.5" fill="#ffffff" />
                <circle cx="238" cy="226" r="3.6" fill="#8ad8b8" />
              </g>

              {/* Central Surya Core */}
              <circle cx="200" cy="200" r="22" fill="url(#nxSunGlow)" />
              <circle cx="200" cy="200" r="28" fill="none" stroke="rgba(255,231,158,0.45)" strokeWidth="1.5" />
            </svg>

            {ZODIAC_NODES.map((node) => {
              const active = node.id === selected.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  aria-label={`${node.english} (${node.sanskrit}), ruled by ${node.ruler}`}
                  aria-pressed={active}
                  onClick={() => setSelectedId(node.id)}
                  style={{ left: node.leftPct, top: node.topPct, transform: "translate(-50%, -50%)" }}
                  className={`nx-orrery-sign-btn absolute flex h-9 w-9 items-center justify-center rounded-full border text-sm font-bold shadow-md transition ${
                    active
                      ? "scale-110 border-[#ffe79e] bg-[#7a1526] text-white ring-2 ring-[#ffe79e]"
                      : "border-[#d8aa5b] bg-[#fffaf3] text-[#14233a] hover:bg-white"
                  }`}
                >
                  <span aria-hidden="true">{node.symbol}</span>
                </button>
              );
            })}
          </div>

          <div>
            <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Select zodiac sign">
              {ZODIAC_NODES.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  className="nx-orrery-chip"
                  aria-pressed={node.id === selected.id}
                  onClick={() => setSelectedId(node.id)}
                >
                  <span aria-hidden="true">{node.symbol}</span>
                  <span>{node.english}</span>
                </button>
              ))}
            </div>

            <div
              aria-live="polite"
              data-testid="orrery-detail-card"
              className="rounded-xl border border-[#dec7a9] bg-[#fffaf3] p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="grid h-10 w-10 place-items-center rounded-full bg-[#7a1526] text-lg font-bold text-white"
                  >
                    {selected.symbol}
                  </span>
                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#14233a]">
                      {selected.english} · {selected.sanskrit}
                    </h3>
                    <p className="text-xs font-semibold text-[#5b4338]">{selected.dates}</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#14233a] px-3 py-1 text-xs font-bold text-white">
                  {selected.element} Sign
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#2b3140]">{selected.insight}</p>
              <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#7a1526]">
                Ruling Graha: {selected.ruler}
              </p>

              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link href="/kundli" className="nx-a-button nx-a-primary">
                  <Sparkles size={15} aria-hidden="true" />
                  <span>Create Free Kundli</span>
                </Link>
                <Link href="/horoscope" className="nx-a-button">
                  <span>Daily Horoscope</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link href="/reports" className="nx-a-button">
                  <span>View 15 Reports</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
