// Dates of substantive published changes. Never infer them from a request or build time.
const revisions = new Map<string, string>([
  ["/zodiac", "2027-01-01"],
  ["/blog/lagna-vs-rashi", "2027-01-01"],
  ["/hi/kundli-milan", "2027-01-01"],
  ["/hi/free-kundli", "2027-01-01"],
  ["/matchmaking", "2027-01-01"],
  ["/reports/premium-kundli", "2027-01-01"],
  ["/reports/couple-kundli", "2027-01-01"],
  ["/reports/career-report", "2027-01-01"],
  ["/reports/wealth-report", "2027-01-01"],
  ["/reports/love-report", "2027-01-01"],
  ["/reports/baby-name-report", "2027-01-01"],
  ["/reports/sade-sati-report", "2027-01-01"],
  ["/reports/manglik-kaal-sarp-report", "2027-01-01"],
  ["/reports/numerology-lo-shu-report", "2027-01-01"],
  ["/reports/name-correction-report", "2027-01-01"],
  ["/reports/yearly-horoscope-report", "2027-01-01"],
  ["/reports/transit-report", "2027-01-01"],
  ["/reports/rahu-ketu-report", "2027-01-01"],
  ["/reports/jupiter-transit-report", "2027-01-01"],
  ["/reports/fortune-report", "2027-01-01"],
]);

export function editorialRevision(path: string) {
  return revisions.get(path);
}
