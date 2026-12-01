import type { ZodiacSlug } from "@/lib/zodiac";

/** Decorative, self-hosted artwork cropped from the owner-approved 1 Dec 2026
 * royal zodiac design. One cached sprite, no platform emoji or remote calls.
 * The adjoining visible sign name supplies the accessible label. */
export function RoyalZodiacMedallion({ sign, large = false }: { sign: ZodiacSlug; large?: boolean }) {
  return <span aria-hidden="true" data-zodiac-sign={sign}
    className={large ? "nx-royal-medallion nx-royal-medallion-large" : "nx-royal-medallion"} />;
}
