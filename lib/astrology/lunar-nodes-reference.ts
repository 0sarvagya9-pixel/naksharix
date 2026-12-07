/** Original explanatory copy for the astronomical positions used by this app.
 * Node definitions: NASA GSFC, Eclipses and the Moon's Orbit, section 4.4.
 * The Rahu/Ketu naming matches the transit engine's existing node convention. */
export const lunarNodeReferences = {
  rahu: {
    id: "lunar-node-rahu",
    heading: "Rahu — the ascending lunar node",
    answer: "In this transit reference, Rahu names the Moon's ascending node: the point where its orbit crosses the ecliptic from south to north. The ecliptic is the plane of Earth's orbit around the Sun.",
  },
  ketu: {
    id: "lunar-node-ketu",
    heading: "Ketu — the descending lunar node",
    answer: "In this transit reference, Ketu names the Moon's descending node: the point where its orbit crosses the ecliptic from north to south. It is opposite Rahu, 180° away around the zodiac.",
  },
} as const;

export type LunarNodeKey = keyof typeof lunarNodeReferences;
