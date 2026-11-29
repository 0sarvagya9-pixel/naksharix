import { getCurrentUser } from "@/lib/auth/jwt";
import { fail } from "@/lib/api";
import { prisma } from "@/lib/db";
import { r31Hash } from "@/lib/business-integrations/white-label/assets";
import { R31_MAX_ASSET_BYTES } from "@/lib/business-integrations/white-label/contract";
import { r31ApiError, r31SchemaReady, r31ApprovalAdmin } from "@/lib/business-integrations/white-label/guards";
import { privateBrandingResponse as privateResponse } from "../../registry";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return privateResponse(fail("Unauthenticated", 401));
    const { id } = await context.params;
    if (!id || id.length > 100) return privateResponse(fail("Logo not found.", 404));
    if (!await r31SchemaReady()) return privateResponse(fail("Branding registry unavailable.", 503));
    const admin = await r31ApprovalAdmin();
    const brand = await prisma.r31BrandProfile.findFirst({ where: { id, ...(admin ? {} : { tenant: { ownerUserId: user.id } }) }, include: { asset: true } });
    if (!brand) return privateResponse(fail("Logo not found.", 404));
    const asset = brand.asset;
    if (asset.tenantId !== brand.tenantId || asset.mimeType !== "image/png" || asset.size !== asset.bytes.length || asset.size < 1 || asset.size > R31_MAX_ASSET_BYTES || r31Hash(asset.bytes) !== brand.assetHash || asset.sha256 !== brand.assetHash) return privateResponse(fail("Stored logo integrity check failed.", 503));
    return privateResponse(new Response(Uint8Array.from(asset.bytes), { headers: {
      "Content-Type": "image/png", "Content-Length": String(asset.size),
      "Content-Disposition": 'inline; filename="private-brand-logo.png"',
      "X-Content-SHA256": brand.assetHash, "Referrer-Policy": "no-referrer"
    } }));
  } catch (error) { return privateResponse(r31ApiError(error)); }
}
