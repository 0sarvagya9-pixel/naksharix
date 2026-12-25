"use client";

/**
 * Celestial ivory/gold/burgundy canvas behind the public layout.
 * Decorative SVG constellations, center-locked orbital meridian rings, and staggered twinkling stars.
 * Respects prefers-reduced-motion: reduce and preserves WCAG contrast.
 */
const CONSTELLATION_STARS = [
  { cx: 120, cy: 118, r: 2.1, cls: "nx-constellation-star" },
  { cx: 245, cy: 84, r: 1.6, cls: "nx-constellation-star-alt" },
  { cx: 360, cy: 142, r: 2.2, cls: "nx-constellation-star" },
  { cx: 478, cy: 108, r: 1.5, cls: "nx-constellation-star-alt" },
  { cx: 880, cy: 112, r: 1.9, cls: "nx-constellation-star-alt" },
  { cx: 1035, cy: 175, r: 2.4, cls: "nx-constellation-star" },
  { cx: 1190, cy: 96, r: 1.8, cls: "nx-constellation-star-alt" },
  { cx: 1325, cy: 158, r: 2.1, cls: "nx-constellation-star" },
  { cx: 195, cy: 590, r: 2.0, cls: "nx-constellation-star-alt" },
  { cx: 328, cy: 654, r: 1.6, cls: "nx-constellation-star" },
  { cx: 1120, cy: 660, r: 2.2, cls: "nx-constellation-star" },
  { cx: 1290, cy: 610, r: 1.7, cls: "nx-constellation-star-alt" },
];

export function PremiumCosmicBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse at 14% 16%, rgba(215,153,83,.18), transparent 40%), radial-gradient(ellipse at 88% 80%, rgba(122,21,38,.09), transparent 38%), linear-gradient(145deg,#fffaf3 0%,#fcf1e4 56%,#f5e4d1 100%)",
      }}
    >
      <div className="absolute -left-28 top-20 h-[30rem] w-[30rem] rounded-full border border-[#c38954]/18" />
      <div className="absolute -right-32 bottom-14 h-[28rem] w-[28rem] rounded-full border border-[#9a4d58]/14" />
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full opacity-60">
        <g stroke="rgba(183,128,49,0.22)" strokeWidth="0.9" fill="none" strokeDasharray="3 6">
          <polyline points="120,118 245,84 360,142 478,108" />
          <polyline points="880,112 1035,175 1190,96 1325,158" />
          <polyline points="195,590 328,654" />
        </g>
        <g className="nx-orbit-spin-slow" style={{ transformOrigin: "1220px 180px" }}>
          <circle cx="1220" cy="180" r="142" fill="none" stroke="rgba(183,128,49,0.18)" strokeWidth="1" strokeDasharray="4 8" />
          <circle cx="1220" cy="180" r="98" fill="none" stroke="rgba(122,21,38,0.10)" strokeWidth="0.8" strokeDasharray="2 7" />
          <circle cx="1220" cy="38" r="3.4" fill="#b78031" opacity="0.6" />
        </g>
        {CONSTELLATION_STARS.map((star, idx) => (
          <circle
            key={idx}
            cx={star.cx}
            cy={star.cy}
            r={star.r}
            fill={idx % 3 === 0 ? "#8f3542" : "#b78031"}
            className={star.cls}
          />
        ))}
      </svg>
    </div>
  );
}
