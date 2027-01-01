// Work in whole arcminutes to keep both endpoints exact.
export function signPosition(degrees: string, minutes: string) {
  if (!/^\d{1,3}$/.test(degrees) || !/^\d{1,2}$/.test(minutes)) return null;
  const d = Number(degrees), m = Number(minutes);
  if (m > 59 || d > 360 || (d === 360 && m !== 0)) return null;
  const total = (d * 60 + m) % (360 * 60);
  return { index: Math.floor(total / 1800), degrees: Math.floor(total / 60) % 30, minutes: m };
}
