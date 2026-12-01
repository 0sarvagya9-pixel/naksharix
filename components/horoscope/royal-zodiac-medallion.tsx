import Image from "next/image";
import type { ZodiacSlug } from "@/lib/zodiac";

/** Each sign uses its own local, alpha-transparent native 352 x 352 WebP.
 * The image is decorative; the adjacent real HTML sign name labels its link.
 * Pre-encoded artwork bypasses Next's second compression pass. */
export function RoyalZodiacMedallion({ sign, large = false }: { sign: ZodiacSlug; large?: boolean }) {
  return <Image aria-hidden="true" data-zodiac-sign={sign}
    src={`/zodiac-signs/royal-v2/${sign}.webp`} alt="" width={352} height={352}
    unoptimized loading={large ? "eager" : "lazy"} fetchPriority={large ? "high" : undefined}
    className={large ? "nx-royal-medallion nx-royal-medallion-large" : "nx-royal-medallion"} />;
}
