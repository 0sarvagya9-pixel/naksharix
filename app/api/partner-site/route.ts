import { prisma } from "@/lib/db";
import { publicBrandBinding } from "@/lib/business-integrations/white-label/host-binding";
import { r31Enabled } from "@/lib/business-integrations/white-label/guards";
import { r31Hash } from "@/lib/business-integrations/white-label/assets";
import { brandNameSchema, R31_ATTRIBUTION, R31_MAX_ASSET_BYTES, R31_SCOPE } from "@/lib/business-integrations/white-label/contract";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, no-store",
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
  "Vary": "Host"
};

export async function GET(request: Request) {
  const binding = publicBrandBinding(request.headers.get("x-naksharix-public-site"));
  const unavailable = (status = 404) => new Response(null, { status, headers });
  if (!binding?.profileId || !r31Enabled()) return unavailable();
  const now = new Date();
  try {
    // Pin the exact publication profile, tenant contract, domain proof and grant in one query.
    const profile = await prisma.r31BrandProfile.findFirst({
      where: {
        id: binding.profileId, status: "APPROVED", revokedAt: null, approvedAt: { not: null }, approvedById: { not: null },
        tenant: {
          status: "ACTIVE", contractExpiresAt: { gt: now },
          r31Domains: { some: { hostname: binding.hostname, status: "VERIFIED", revokedAt: null, verifiedUntil: { gt: now } } },
          r31ReportGrants: { some: { scope: R31_SCOPE, status: "ACTIVE", expiresAt: { gt: now } } }
        }
      },
      select: { displayName: true, assetHash: true, asset: { select: { bytes: true, size: true, mimeType: true } } }
    });
    if (!profile || !brandNameSchema.safeParse(profile.displayName).success) return unavailable();
    const { bytes, size, mimeType } = profile.asset;
    if (mimeType !== "image/png" || !size || size !== bytes.length || size > R31_MAX_ASSET_BYTES ||
        r31Hash(bytes) !== profile.assetHash) return unavailable(503);
    const name = profile.displayName.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const logo = Buffer.from(bytes).toString("base64");
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title><main><img src="data:image/png;base64,${logo}" alt="" width="128"><h1>${name}</h1><p>${R31_ATTRIBUTION}</p><a href="https://naksharix.com/reports">Explore reports on Naksharix</a></main></html>`, { headers });
  } catch {
    return unavailable(503);
  }
}
