import { getCurrentUser } from "@/lib/auth/jwt";
import { fail, ok } from "@/lib/api";
import { sharedRateLimitResponse } from "@/lib/security/rate-limit";
import { r31PreviewSchema } from "@/lib/business-integrations/white-label/contract";
import { r31ApiError, r31SchemaReady, readR31Json, requireR31Enabled } from "@/lib/business-integrations/white-label/guards";
import { createR31Preview } from "@/lib/business-integrations/white-label/previews";
import { privateBrandingResponse as privateResponse } from "../registry";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return privateResponse(fail("Unauthenticated", 401));
    requireR31Enabled();
    if (!await r31SchemaReady()) return privateResponse(fail("Branding registry unavailable.", 503));
    const limited = await sharedRateLimitResponse("business-branding-preview", user.id, 6, 60_000);
    if (limited) return privateResponse(limited);
    const input = await readR31Json(request, r31PreviewSchema);
    const result = await createR31Preview(user.id, input);
    return privateResponse(ok(result, { status: result.replayed ? 200 : 201 }));
  } catch (error) { return privateResponse(r31ApiError(error)); }
}
