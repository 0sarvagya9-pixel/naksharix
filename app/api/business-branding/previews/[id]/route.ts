import { getCurrentUser } from "@/lib/auth/jwt";
import { fail } from "@/lib/api";
import { r31ApiError, r31SchemaReady, r31ApprovalAdmin } from "@/lib/business-integrations/white-label/guards";
import { readR31Preview } from "@/lib/business-integrations/white-label/previews";
import { privateBrandingResponse as privateResponse } from "../../registry";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return privateResponse(fail("Unauthenticated", 401));
    const { id } = await context.params;
    if (!id || id.length > 100) return privateResponse(fail("Private file not found.", 404));
    if (!await r31SchemaReady()) return privateResponse(fail("Branding registry unavailable.", 503));
    const admin = await r31ApprovalAdmin();
    const file = await readR31Preview(admin?.id ?? user.id, id, Boolean(admin));
    return privateResponse(new Response(file.bytes, { headers: {
      "Content-Type": "application/pdf", "Content-Length": String(file.size),
      "Content-Disposition": 'inline; filename="naksharix-private-brand-preview.pdf"',
      "X-Content-SHA256": file.checksum, "Referrer-Policy": "no-referrer"
    } }));
  } catch (error) { return privateResponse(r31ApiError(error)); }
}
