"use client";

/** Celestial ivory/gold/burgundy canvas behind the public layout.
 * Decorative SVG constellations, orbital rings, and stars respect prefers-reduced-motion.
 */
const CONSTELLATION_STARS = [
  { cx: 140, cy: 130, r: 2.2, cls: "nx-constellation-star" },
  { cx: 295, cy: 88, r: 1.8, cls: "nx-constellation-star-alt" },
  { cx: 465, cy: 168, r: 2.4, cls: "nx-constellation-star" },
  { cx: 920, cy: 120, r: 2.2, cls: "nx-constellation-star-alt" },
  { cx: 1120, cy: 195, r: 2.6, cls: "nx-constellation-star" },
  { cx: 1275, cy: 96, r: 1.9, cls: "nx-constellation-star-alt" },
  { cx: 215, cy: 610, r: 2.1, cls: "nx-constellation-star-alt" },
  { cx: 1190, cy: 690, r: 2.4, cls: "nx-constellation-star" },
];

export function PremiumCosmicBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background: "radial-gradient(ellipse at 13% 18%, rgba(215,153,83,.20), transparent 39%), radial-gradient(ellipse at 90% 78%, rgba(143,53,66,.12), transparent 38%), linear-gradient(145deg,#fffaf2 0%,#fcefe2 58%,#f5e2d0 100%)"
      }}>
      <div className="absolute -left-28 top-20 h-[30rem] w-[30rem] rounded-full border border-[#c38954]/20" />
      <div className="absolute -right-32 bottom-14 h-[28rem] w-[28rem] rounded-full border border-[#9a4d58]/15" />
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full opacity-55"
      >
        <g stroke="rgba(183,128,49,0.22)" strokeWidth="0.9" fill="none" strokeDasharray="3 6">
          <polyline points="140,130 295,88 465,168" />
          <polyline points="920,120 1120,195 1275,96" />
        </g>
        <g className="nx-orbit-spin-slow" style={{ transformOrigin: "1220px 180px" }}>
          <circle cx="1220" cy="180" r="142" fill="none" stroke="rgba(183,128,49,0.16)" strokeWidth="1" strokeDasharray="4 8" />
          <circle cx="1220" cy="38" r="3.6" fill="#b78031" opacity="0.55" />
        </g>
        {CONSTELLATION_STARS.map((star, idx) => (
          <circle
            key={idx}
            cx={star.cx}
            cy={star.cy}
            r={star.r}
            fill={idx % 2 === 0 ? "#b78031" : "#8f3542"}
            className={star.cls}
          />
        ))}
      </svg>
    </div>
  );
}
