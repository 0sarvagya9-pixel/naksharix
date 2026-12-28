import { rashiCsv } from "@/lib/rashi-reference";
import { canonicalSeoOrigin } from "@/lib/seo-origin";
import { env } from "@/lib/env";

export function GET() {
  return new Response(rashiCsv(canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="naksharix-rashi-reference.csv"',
      "Cache-Control": "public, max-age=3600",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
