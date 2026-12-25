"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowRight, Compass, Pause, Play, Sparkles } from "lucide-react";
import { ZodiacIcon, type ZodiacSignId } from "@/components/visual/zodiac-icons";

interface ZodiacNode {
  id: ZodiacSignId;
  english: string;
  sanskrit: string;
  element: "Fire" | "Earth" | "Air" | "Water";
  modality: "Chara (Cardinal)" | "Sthira (Fixed)" | "Dvisvabhava (Dual)";
  ruler: string;
  nakshatras: string;
  dates: string;
  insight: string;
  leftPct: string;
  topPct: string;
  angleDeg: number;
}

const RAW_SIGNS: Array<Omit<ZodiacNode, "leftPct" | "topPct" | "angleDeg">> = [
  { id: "aries", english: "Aries", sanskrit: "Mesha", element: "Fire", modality: "Chara (Cardinal)", ruler: "Mangala (Mars)", nakshatras: "Ashwini · Bharani · Krittika", dates: "Apr 14 – May 14", insight: "Bold starter energy driven by courage, quick initiatives, and fresh beginnings." },
  { id: "taurus", english: "Taurus", sanskrit: "Vrishabha", element: "Earth", modality: "Sthira (Fixed)", ruler: "Shukra (Venus)", nakshatras: "Krittika · Rohini · Mrigashira", dates: "May 15 – Jun 14", insight: "Grounded steadiness attuned to harmony, devotion, and lasting craft." },
  { id: "gemini", english: "Gemini", sanskrit: "Mithuna", element: "Air", modality: "Dvisvabhava (Dual)", ruler: "Budha (Mercury)", nakshatras: "Mrigashira · Ardra · Punarvasu", dates: "Jun 15 – Jul 15", insight: "Curious intellect connecting ideas, dialogue, and adaptive learning." },
  { id: "cancer", english: "Cancer", sanskrit: "Karka", element: "Water", modality: "Chara (Cardinal)", ruler: "Chandra (Moon)", nakshatras: "Punarvasu · Pushya · Ashlesha", dates: "Jul 16 – Aug 16", insight: "Nurturing intuition guided by emotional depth, home, and memory." },
  { id: "leo", english: "Leo", sanskrit: "Simha", element: "Fire", modality: "Sthira (Fixed)", ruler: "Surya (Sun)", nakshatras: "Magha · Purva Phalguni · Uttara Phalguni", dates: "Aug 17 – Sep 16", insight: "Radiant self-expression anchored in dignity, warmth, and leadership." },
  { id: "virgo", english: "Virgo", sanskrit: "Kanya", element: "Earth", modality: "Dvisvabhava (Dual)", ruler: "Budha (Mercury)", nakshatras: "Uttara Phalguni · Hasta · Chitra", dates: "Sep 17 – Oct 16", insight: "Precision and thoughtful service balancing detail with practical care." },
  { id: "libra", english: "Libra", sanskrit: "Tula", element: "Air", modality: "Chara (Cardinal)", ruler: "Shukra (Venus)", nakshatras: "Chitra · Swati · Vishakha", dates: "Oct 17 – Nov 15", insight: "Poised diplomacy seeking fairness, partnership, and aesthetic balance." },
  { id: "scorpio", english: "Scorpio", sanskrit: "Vrishchika", element: "Water", modality: "Sthira (Fixed)", ruler: "Mangala (Mars)", nakshatras: "Vishakha · Anuradha · Jyeshtha", dates: "Nov 16 – Dec 15", insight: "Quiet resilience exploring inner truth, transformation, and focus." },
  { id: "sagittarius", english: "Sagittarius", sanskrit: "Dhanu", element: "Fire", modality: "Dvisvabhava (Dual)", ruler: "Guru (Jupiter)", nakshatras: "Mula · Purva Ashadha · Uttara Ashadha", dates: "Dec 16 – Jan 13", insight: "Expansive curiosity drawn toward wisdom, dharma, and distant horizons." },
  { id: "capricorn", english: "Capricorn", sanskrit: "Makara", element: "Earth", modality: "Chara (Cardinal)", ruler: "Shani (Saturn)", nakshatras: "Uttara Ashadha · Shravana · Dhanishta", dates: "Jan 14 – Feb 12", insight: "Patient discipline building enduring foundations step by step." },
  { id: "aquarius", english: "Aquarius", sanskrit: "Kumbha", element: "Air", modality: "Sthira (Fixed)", ruler: "Shani (Saturn)", nakshatras: "Dhanishta · Shatabhisha · Purva Bhadrapada", dates: "Feb 13 – Mar 13", insight: "Inventive clarity focused on community progress and original thought." },
  { id: "pisces", english: "Pisces", sanskrit: "Meena", element: "Water", modality: "Dvisvabhava (Dual)", ruler: "Guru (Jupiter)", nakshatras: "Purva Bhadrapada · Uttara Bhadrapada · Revati", dates: "Mar 14 – Apr 13", insight: "Gentle imagination bridging compassion, dreams, and contemplative calm." },
];

const ZODIAC_NODES: ZodiacNode[] = RAW_SIGNS.map((sign, index) => {
  const angleDeg = -90 + index * 30;
  const angleRad = (angleDeg * Math.PI) / 180;
  return {
    ...sign,
    angleDeg,
    leftPct: `${(50 + 42.6 * Math.cos(angleRad)).toFixed(2)}%`,
    topPct: `${(50 + 42.6 * Math.sin(angleRad)).toFixed(2)}%`,
  };
});

const DIAL_STARS = [
  { x: 112, y: 120, r: 1.4, cls: "nx-constellation-star" },
  { x: 344, y: 108, r: 1.5, cls: "nx-constellation-star-alt" },
  { x: 372, y: 266, r: 1.3, cls: "nx-constellation-star" },
  { x: 104, y: 318, r: 1.6, cls: "nx-constellation-star-alt" },
  { x: 264, y: 92, r: 1.1, cls: "nx-constellation-star" },
  { x: 158, y: 356, r: 1.2, cls: "nx-constellation-star-alt" },
  { x: 332, y: 342, r: 1.5, cls: "nx-constellation-star" },
  { x: 184, y: 106, r: 1.1, cls: "nx-constellation-star-alt" },
];

const ELEMENT_DOT: Record<ZodiacNode["element"], string> = {
  Fire: "bg-amber-600",
  Earth: "bg-emerald-700",
  Air: "bg-sky-700",
  Water: "bg-indigo-700",
};

function sectorWedgePath(cx: number, cy: number, rInner: number, rOuter: number, centerDeg: number) {
  const a1 = ((centerDeg - 15) * Math.PI) / 180;
  const a2 = ((centerDeg + 15) * Math.PI) / 180;
  const x1 = cx + rOuter * Math.cos(a1);
  const y1 = cy + rOuter * Math.sin(a1);
  const x2 = cx + rOuter * Math.cos(a2);
  const y2 = cy + rOuter * Math.sin(a2);
  const x3 = cx + rInner * Math.cos(a2);
  const y3 = cy + rInner * Math.sin(a2);
  const x4 = cx + rInner * Math.cos(a1);
  const y4 = cy + rInner * Math.sin(a1);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOuter} ${rOuter} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rInner} ${rInner} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
}

export function InteractiveZodiacOrrery() {
  const [selectedId, setSelectedId] = useState<ZodiacSignId>("aries");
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

  const selectedIndex = Math.max(0, ZODIAC_NODES.findIndex((node) => node.id === selectedId));
  const selected = ZODIAC_NODES[selectedIndex];

  const handleWheelKey = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = ZODIAC_NODES[(idx + 1) % ZODIAC_NODES.length];
      setSelectedId(next.id);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      const prev = ZODIAC_NODES[(idx - 1 + ZODIAC_NODES.length) % ZODIAC_NODES.length];
      setSelectedId(prev.id);
    }
  };

  return (
    <section
      aria-labelledby="nx-orrery-heading"
      className="nx-orrery-section nx-cosmic-reveal"
      data-testid="interactive-zodiac-orrery"
      data-hydrated={hydrated ? "true" : "false"}
    >
      <div className="nx-orrery-shell">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#e5d2b7] pb-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#7a1526]">
              Interactive Celestial Astrolabe · 12 Vedic Rashis
            </p>
            <h2
              id="nx-orrery-heading"
              className="mt-1 font-serif text-2xl font-bold tracking-tight text-[#14233a] sm:text-3xl"
            >
              Explore the Vedic Zodiac Wheel
            </h2>
          </div>
          <button
            type="button"
            className="nx-orrery-toggle inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#c69347]/60 bg-[#14233a] px-4 py-2 text-xs font-bold text-[#ffebc2] shadow-sm transition hover:bg-[#1d3252]"
            aria-pressed={paused}
            onClick={() => setPaused((prev) => !prev)}
          >
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            <span>{paused ? "Play Orbits" : "Pause Orbits"}</span>
          </button>
        </div>

        <div className="nx-orrery-grid">
          <div className="flex flex-col items-center">
            <div
              className={`nx-orrery-stage ${paused ? "nx-celestial-paused" : ""}`}
              aria-label="Interactive 12-sign Vedic zodiac wheel and orbiting planets"
            >
              <svg
                viewBox="0 0 460 460"
                aria-hidden="true"
                className="h-full w-full drop-shadow-[0_20px_38px_rgba(14,25,46,0.24)]"
              >
                <defs>
                  <radialGradient id="nxOrrerySky" cx="50%" cy="46%" r="54%">
                    <stop offset="0%" stopColor="#1e3559" />
                    <stop offset="56%" stopColor="#0f1d34" />
                    <stop offset="100%" stopColor="#070f1e" />
                  </radialGradient>
                  <radialGradient id="nxSunGlow" cx="38%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#fff6d1" />
                    <stop offset="42%" stopColor="#f0bc58" />
                    <stop offset="100%" stopColor="#a85e18" />
                  </radialGradient>
                  <radialGradient id="nxSunCorona" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(248, 206, 118, 0.34)" />
                    <stop offset="100%" stopColor="rgba(248, 206, 118, 0)" />
                  </radialGradient>
                  <radialGradient id="nxPlanetGold" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#fff2ca" />
                    <stop offset="55%" stopColor="#dda247" />
                    <stop offset="100%" stopColor="#7a4c16" />
                  </radialGradient>
                  <radialGradient id="nxPlanetBlue" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#dce9ff" />
                    <stop offset="55%" stopColor="#7598d4" />
                    <stop offset="100%" stopColor="#263d6b" />
                  </radialGradient>
                  <radialGradient id="nxPlanetMars" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#ffd1c4" />
                    <stop offset="55%" stopColor="#d9644a" />
                    <stop offset="100%" stopColor="#6c1e16" />
                  </radialGradient>
                  <radialGradient id="nxPlanetVenus" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="58%" stopColor="#f5dab4" />
                    <stop offset="100%" stopColor="#9c7a4c" />
                  </radialGradient>
                  <radialGradient id="nxPlanetMercury" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#d6fff0" />
                    <stop offset="60%" stopColor="#69b89c" />
                    <stop offset="100%" stopColor="#1e4e3f" />
                  </radialGradient>
                </defs>

                {/* Celestial Outer Bezel & Sky Disc */}
                <circle cx="230" cy="230" r="222" fill="url(#nxOrrerySky)" stroke="#c69347" strokeWidth="2.4" />
                <circle cx="230" cy="230" r="214" fill="none" stroke="rgba(243,211,130,0.28)" strokeWidth="0.9" />
                <circle cx="230" cy="230" r="168" fill="none" stroke="rgba(243,211,130,0.42)" strokeWidth="1.2" />
                <circle cx="230" cy="230" r="162" fill="none" stroke="rgba(243,211,130,0.16)" strokeWidth="0.8" strokeDasharray="2 4" />

                {/* 30-degree Rashi Sector Dividers & Selected Highlight Wedge */}
                <path
                  d={sectorWedgePath(230, 230, 32, 168, selected.angleDeg)}
                  fill="rgba(220, 169, 86, 0.16)"
                  stroke="rgba(243, 211, 130, 0.45)"
                  strokeWidth="1"
                />
                {Array.from({ length: 12 }, (_, idx) => {
                  const rad = ((-105 + idx * 30) * Math.PI) / 180;
                  const x1 = 230 + 144 * Math.cos(rad);
                  const y1 = 230 + 144 * Math.sin(rad);
                  const x2 = 230 + 214 * Math.cos(rad);
                  const y2 = 230 + 214 * Math.sin(rad);
                  return (
                    <line
                      key={idx}
                      x1={x1.toFixed(1)}
                      y1={y1.toFixed(1)}
                      x2={x2.toFixed(1)}
                      y2={y2.toFixed(1)}
                      stroke="rgba(220,169,86,0.22)"
                      strokeWidth="0.9"
                    />
                  );
                })}

                {/* Background Deep-Sky Stars */}
                {DIAL_STARS.map((star, idx) => (
                  <circle
                    key={idx}
                    cx={star.x}
                    cy={star.y}
                    r={star.r}
                    fill="#ffeec4"
                    className={star.cls}
                  />
                ))}

                {/* Outer Nakshatra Constellation Ring (center-locked view-box rotation) */}
                <g className="nx-orbit-ring-outer" style={{ transformOrigin: "230px 230px" }}>
                  <circle cx="230" cy="230" r="154" fill="none" stroke="rgba(243,211,130,0.22)" strokeWidth="0.9" strokeDasharray="1.5 9" />
                  <circle cx="230" cy="76" r="2.2" fill="#f7dfa4" />
                  <circle cx="384" cy="230" r="2.2" fill="#f7dfa4" />
                  <circle cx="230" cy="384" r="2.2" fill="#f7dfa4" />
                  <circle cx="76" cy="230" r="2.2" fill="#f7dfa4" />
                </g>

                {/* Orbit 1: Outer Jupiter & Ringed Saturn (concentric 230,230 rotation) */}
                <g className="nx-orbit-spin-slow" style={{ transformOrigin: "230px 230px" }}>
                  <circle cx="230" cy="230" r="128" fill="none" stroke="rgba(232,191,120,0.34)" strokeWidth="1.2" />
                  <path d="M 230 102 A 128 128 0 0 1 341 166" fill="none" stroke="rgba(243,211,130,0.65)" strokeWidth="1.6" strokeLinecap="round" />
                  <circle cx="230" cy="102" r="7.5" fill="url(#nxPlanetGold)" />
                  <g transform="translate(230, 358)">
                    <ellipse cx="0" cy="0" rx="10.5" ry="3.2" fill="none" stroke="rgba(220,192,140,0.75)" strokeWidth="1.3" transform="rotate(-18)" />
                    <circle cx="0" cy="0" r="5.5" fill="url(#nxPlanetBlue)" />
                  </g>
                </g>

                {/* Orbit 2: Middle Mars & Venus */}
                <g className="nx-orbit-spin-med" style={{ transformOrigin: "230px 230px" }}>
                  <circle cx="230" cy="230" r="90" fill="none" stroke="rgba(255,220,164,0.38)" strokeWidth="1.15" />
                  <path d="M 320 230 A 90 90 0 0 1 230 320" fill="none" stroke="rgba(233,121,100,0.58)" strokeWidth="1.5" strokeLinecap="round" />
                  <circle cx="320" cy="230" r="6.2" fill="url(#nxPlanetMars)" />
                  <circle cx="140" cy="230" r="5.4" fill="url(#nxPlanetVenus)" />
                </g>

                {/* Orbit 3: Inner Chandra (Moon) & Budha (Mercury) */}
                <g className="nx-orbit-spin-fast" style={{ transformOrigin: "230px 230px" }}>
                  <circle cx="230" cy="230" r="54" fill="none" stroke="rgba(255,240,214,0.44)" strokeWidth="1.1" strokeDasharray="3 5" />
                  <circle cx="230" cy="176" r="4.8" fill="#ffffff" />
                  <circle cx="277" cy="257" r="4" fill="url(#nxPlanetMercury)" />
                </g>

                {/* Central Surya Corona & Radiant Core */}
                <circle cx="230" cy="230" r="42" fill="url(#nxSunCorona)" />
                <circle cx="230" cy="230" r="23" fill="url(#nxSunGlow)" />
                <circle cx="230" cy="230" r="29" fill="none" stroke="rgba(255,231,158,0.5)" strokeWidth="1.2" />
              </svg>

              {ZODIAC_NODES.map((node, index) => {
                const active = node.id === selected.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-label={`${node.english} (${node.sanskrit}), ruled by ${node.ruler}`}
                    aria-pressed={active}
                    onClick={() => setSelectedId(node.id)}
                    onKeyDown={(event) => handleWheelKey(event, index)}
                    style={{ left: node.leftPct, top: node.topPct, transform: "translate(-50%, -50%)" }}
                    className={`nx-orrery-sign-btn absolute flex h-9 w-9 items-center justify-center rounded-full border shadow-md transition-all duration-200 ${
                      active
                        ? "scale-115 border-[#ffe79e] bg-[#7a1526] text-[#fff4d6] ring-2 ring-[#ffe79e]/80 shadow-[0_0_16px_rgba(243,211,130,0.48)]"
                        : "border-[#c69347]/80 bg-[#0e1b33] text-[#f3cf86] hover:scale-105 hover:border-[#ffe79e] hover:bg-[#172b4f]"
                    }`}
                  >
                    <ZodiacIcon id={node.id} size={17} />
                  </button>
                );
              })}
            </div>
            <p className="mt-3 max-w-sm text-center text-[11px] leading-relaxed text-[#5e564c]">
              Decorative celestial orrery illustrating the 12 Vedic Rashis. Generate a Free Kundli for astronomically calculated Lahiri planetary positions.
            </p>
          </div>

          <div>
            <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Select zodiac sign">
              {ZODIAC_NODES.map((node) => {
                const active = node.id === selected.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    className="nx-orrery-chip group"
                    aria-pressed={active}
                    onClick={() => setSelectedId(node.id)}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${active ? "bg-white/15 text-[#ffe79e]" : "bg-[#14233a]/8 text-[#7a1526]"}`}>
                      <ZodiacIcon id={node.id} size={14} />
                    </span>
                    <span className="flex flex-col items-start leading-tight text-left">
                      <span className="text-xs font-bold">{node.english}</span>
                      <span className={`text-[10px] font-medium ${active ? "text-[#f8e1c8]" : "text-[#6a5d52]"}`}>
                        {node.sanskrit}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`ml-auto h-1.5 w-1.5 rounded-full ${active ? "bg-[#ffe79e]" : ELEMENT_DOT[node.element]}`}
                    />
                  </button>
                );
              })}
            </div>

            <div
              key={selected.id}
              aria-live="polite"
              data-testid="orrery-detail-card"
              className="nx-orrery-detail-panel overflow-hidden rounded-2xl border border-[#d6bc98] bg-[#fffaf3] shadow-[0_14px_34px_rgba(20,35,58,0.08)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#12223c] via-[#1a2f51] to-[#263858] px-5 py-4 text-white">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="grid h-12 w-12 place-items-center rounded-full border border-[#f2cf88]/60 bg-[#7a1526] text-[#fff4d6] shadow-inner"
                  >
                    <ZodiacIcon id={selected.id} size={23} />
                  </span>
                  <div>
                    <h3 className="font-serif text-xl font-bold tracking-tight text-white">
                      {selected.english} · {selected.sanskrit}
                    </h3>
                    <p className="text-xs font-medium text-[#e8d5b7]">{selected.dates}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-[#f2cf88]/40 bg-[#0b1526]/70 px-3 py-1 text-[11px] font-bold text-[#f7dca2]">
                    {selected.element} Sign
                  </span>
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white">
                    {selected.modality}
                  </span>
                </div>
              </div>

              <div className="p-5">
                <p className="text-sm leading-relaxed text-[#262e3d]">{selected.insight}</p>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#e7d8c3] bg-white/80 px-3.5 py-2.5">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7a1526]">
                      Ruling Graha
                    </span>
                    <span className="mt-0.5 block text-xs font-bold text-[#14233a]">
                      {selected.ruler}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#e7d8c3] bg-white/80 px-3.5 py-2.5">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7a1526]">
                      Nakshatras Covered
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-[#14233a]">
                      <Compass size={12} className="shrink-0 text-[#b78031]" aria-hidden="true" />
                      {selected.nakshatras}
                    </span>
                  </div>
                </div>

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
      </div>
    </section>
  );
}
