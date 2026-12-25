"use client";

import { useState } from "react";
import { Compass, Layers, Sparkles } from "lucide-react";

interface PreviewHouse {
  house: number;
  roman: string;
  bhava: string;
  domain: string;
  points: string;
  x: number;
  y: number;
}

/**
 * Exact North Indian Kundli diamond-in-square geometry (viewBox 0 0 420 420).
 * Inner square margins match authentic Vedic chart proportions: (18, 18) to (402, 402), mid 210.
 * Anti-clockwise Bhava ordering starting from top-center diamond (House 1 / Lagna).
 */
const PREVIEW_HOUSES: PreviewHouse[] = [
  { house: 1, roman: "I", bhava: "Tanu Bhava · Lagna", domain: "Self, vitality, personality & life path", points: "210,18 306,114 210,210 114,114", x: 210, y: 114 },
  { house: 2, roman: "II", bhava: "Dhana Bhava", domain: "Wealth, speech, family & values", points: "18,18 210,18 114,114", x: 114, y: 58 },
  { house: 3, roman: "III", bhava: "Sahaja Bhava", domain: "Courage, communication & siblings", points: "18,18 114,114 18,210", x: 58, y: 114 },
  { house: 4, roman: "IV", bhava: "Sukha Bhava", domain: "Home, mother, comfort & inner peace", points: "114,114 210,210 114,306 18,210", x: 114, y: 210 },
  { house: 5, roman: "V", bhava: "Putra Bhava", domain: "Intellect, creativity, learning & children", points: "18,210 114,306 18,402", x: 58, y: 306 },
  { house: 6, roman: "VI", bhava: "Ari Bhava", domain: "Service, daily discipline, health & resilience", points: "114,306 210,402 18,402", x: 114, y: 362 },
  { house: 7, roman: "VII", bhava: "Yuvati Bhava", domain: "Partnership, marriage & commitments", points: "210,210 306,306 210,402 114,306", x: 210, y: 306 },
  { house: 8, roman: "VIII", bhava: "Randhra Bhava", domain: "Transformation, research & longevity", points: "210,402 306,306 402,402", x: 306, y: 362 },
  { house: 9, roman: "IX", bhava: "Dharma Bhava", domain: "Higher wisdom, fortune, mentors & travel", points: "306,306 402,210 402,402", x: 362, y: 306 },
  { house: 10, roman: "X", bhava: "Karma Bhava", domain: "Career, calling, reputation & authority", points: "210,210 306,114 402,210 306,306", x: 306, y: 210 },
  { house: 11, roman: "XI", bhava: "Labha Bhava", domain: "Gains, aspirations & community networks", points: "306,114 402,18 402,210", x: 362, y: 114 },
  { house: 12, roman: "XII", bhava: "Vyaya Bhava", domain: "Reflection, rest, foreign lands & moksha", points: "210,18 402,18 306,114", x: 306, y: 58 },
];

export function KundliChartPreview({
  eyebrow = "TRADITIONAL NORTH INDIAN TEMPLATE",
  title = "Your Kundli, at a glance",
}: {
  eyebrow?: string;
  title?: string;
}) {
  const [activeHouse, setActiveHouse] = useState<number>(1);
  const selected = PREVIEW_HOUSES.find((h) => h.house === activeHouse) ?? PREVIEW_HOUSES[0];

  return (
    <aside
      className="nx-gallery-kundli-preview nx-kundli-blueprint"
      data-testid="kundli-chart-preview"
      aria-label="Traditional North Indian 12-house Kundli template before calculation"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="nx-gallery-kundli-eyebrow">{eyebrow}</p>
          <h2 className="mt-1">{title}</h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c69347]/45 bg-[#101e38] px-3 py-1 text-[11px] font-bold tracking-wide text-[#f2cf88]">
          <Sparkles size={12} aria-hidden="true" />
          Lahiri · D1 + D9
        </span>
      </div>

      <div className="mt-4 rounded-2xl border border-[#c69347]/40 bg-gradient-to-b from-[#0b1528] via-[#101e38] to-[#0b1528] p-4 shadow-[0_18px_40px_rgba(11,21,40,0.22),inset_0_1px_0_rgba(242,207,136,0.18)]">
        <div className="mx-auto aspect-square w-full max-w-[360px]">
          <svg
            viewBox="0 0 420 420"
            className="h-full w-full select-none"
            role="group"
            aria-label="Authentic 12-house North Indian Kundli blueprint showing Tanu through Vyaya Bhavas prior to birth detail calculation"
          >
            <defs>
              <radialGradient id="nxKundliGlow" cx="50%" cy="35%" r="65%">
                <stop offset="0%" stopColor="rgba(220, 169, 86, 0.14)" />
                <stop offset="100%" stopColor="rgba(11, 21, 40, 0)" />
              </radialGradient>
            </defs>

            {/* Decorative manuscript outer border & radial glow */}
            <rect x="6" y="6" width="408" height="408" rx="10" fill="#091325" stroke="rgba(198,147,71,0.32)" strokeWidth="1.2" />
            <rect x="18" y="18" width="384" height="384" rx="2" fill="url(#nxKundliGlow)" stroke="#c69347" strokeWidth="2" />

            {/* Interactive 12-House Polygons */}
            {PREVIEW_HOUSES.map((item) => {
              const active = item.house === activeHouse;
              return (
                <g key={item.house}>
                  <polygon
                    points={item.points}
                    tabIndex={0}
                    role="button"
                    aria-pressed={active}
                    aria-label={`House ${item.house} (${item.bhava}): ${item.domain}`}
                    fill={active ? "rgba(198, 147, 71, 0.22)" : item.house === 1 ? "rgba(198, 147, 71, 0.08)" : "rgba(16, 30, 56, 0.45)"}
                    stroke={active ? "#f3d382" : "rgba(198, 147, 71, 0.52)"}
                    strokeWidth={active ? 2 : 1.15}
                    className="cursor-pointer outline-none transition-colors duration-200 hover:fill-[rgba(198,147,71,0.16)] focus:stroke-[#f3d382]"
                    onMouseEnter={() => setActiveHouse(item.house)}
                    onFocus={() => setActiveHouse(item.house)}
                    onClick={() => setActiveHouse(item.house)}
                  />
                  <text
                    x={item.x}
                    y={item.y - (item.house === 1 ? 8 : 5)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="pointer-events-none font-serif text-[13px] font-bold"
                    fill={active ? "#ffe5a3" : "#e3ba6c"}
                  >
                    {item.roman}
                  </text>
                  <text
                    x={item.x}
                    y={item.y + (item.house === 1 ? 10 : 10)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="pointer-events-none text-[9.5px] font-semibold tracking-wide"
                    fill={active ? "#ffffff" : "rgba(235, 224, 205, 0.78)"}
                  >
                    {item.house === 1 ? "LAGNA" : `H${item.house}`}
                  </text>
                </g>
              );
            })}

            {/* Subtle Center Node Star */}
            <circle cx="210" cy="210" r="3.5" fill="#f3d382" className="pointer-events-none" />
          </svg>
        </div>

        {/* Live Bhava Inspector Readout */}
        <div
          aria-live="polite"
          className="mt-3 rounded-xl border border-[#c69347]/30 bg-[#081020]/90 px-3.5 py-2.5 text-left"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#e3ba6c]">
            House {selected.house} ({selected.roman}) · {selected.bhava}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#e8e0d4]">
            {selected.domain}
          </p>
        </div>

        <p className="mt-2.5 text-center text-[11px] leading-snug text-[#cbbba2]">
          Authentic 12-Bhava template. Planetary placements and signs are calculated after you submit real birth details.
        </p>
      </div>

      <div className="nx-gallery-kundli-mini mt-4">
        <div>
          <strong className="inline-flex items-center justify-center"><Compass size={16} aria-hidden="true" /></strong>
          <small>Ascendant &amp; Lagna</small>
        </div>
        <div>
          <strong className="inline-flex items-center justify-center"><Sparkles size={16} aria-hidden="true" /></strong>
          <small>9 Sidereal Grahas</small>
        </div>
        <div>
          <strong className="inline-flex items-center justify-center"><Layers size={16} aria-hidden="true" /></strong>
          <small>12 Houses &amp; Dasha</small>
        </div>
      </div>
    </aside>
  );
}
