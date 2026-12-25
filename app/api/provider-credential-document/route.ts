import { Prisma } from "@prisma/client";
import { fail, handleApiError, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { credentialState } from "@/lib/astrologers/credentials";
import { providerDocumentIntakeEnabled, scanProviderPdf } from "@/lib/astrologers/document-scan";
import { nextProviderReviewRevision } from "@/lib/astrologers/review-revision";
import { documentSha256, ProviderDocumentError, PROVIDER_DOCUMENT_CONSENT, readProviderPdf } from "@/lib/astrologers/private-document";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Scope = { kind: "astrologer" | "pandit"; id: string };
type Actor = { id: string; role: string; effectiveRole?: string | null };
type Db = Prisma.TransactionClient;
const docSelect = { sha256: true, sizeBytes: true, updatedAt: true } as const;
const admin = (actor: Actor) => ["ADMIN", "SUPER_ADMIN"].includes(actor.role);
function scopeFor(request: Request): Scope | null {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind"), id = url.searchParams.get("id");
  return (kind === "astrologer" || kind === "pandit") && !!id && /^[A-Za-z0-9_-]{1,128}$/.test(id) ? { kind, id } : null;
}
function whereFor(scope: Scope): Prisma.ProviderCredentialDocumentWhereUniqueInput {
  return scope.kind === "astrologer" ? { astrologerProfileId: scope.id } : { pujaPartnerId: scope.id };
}
async function authorizedParent(db: Db, scope: Scope, actor: Actor, action: "read" | "upload" | "remove") {
  if (scope.kind === "pandit") {
    if (!admin(actor)) return null;
    const partner = await db.pujaPartner.findUnique({ where: { id: scope.id }, select: { id: true, updatedAt: true } });
    return partner ? { kind: "pandit" as const, ...partner } : null;
  }
  if (admin(actor) && action === "upload") return null;
  if (!admin(actor) && (actor.role !== "ASTROLOGER" || actor.effectiveRole !== "ASTROLOGER")) return null;
  const profile = await db.astrologerProfile.findUnique({
    where: { id: scope.id },
    select: { id: true, updatedAt: true, userId: true, certificates: true,
      user: { select: { role: true, emailVerified: true, emailVerifiedAt: true } } }
  });
  if (!profile) return null;
  if (!admin(actor) && (profile.userId !== actor.id || profile.user.role !== "ASTROLOGER" ||
      !(profile.user.emailVerified || profile.user.emailVerifiedAt))) return null;
  return { kind: "astrologer" as const, ...profile };
}
function revision(request: Request) {
  const value = request.headers.get("x-provider-document-revision");
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value ? date : null;
}
function metadata(scope: Scope, document: { sha256: string; sizeBytes: number; updatedAt: Date } | null, providerRevision: Date) {
  return { kind: scope.kind, targetId: scope.id, document, providerRevision: providerRevision.toISOString(), intakeEnabled: providerDocumentIntakeEnabled() };
}
function errorResponse(error: unknown) {
  if (error instanceof ProviderDocumentError) return fail(error.message, error.status);
  if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2034", "P2002"].includes(error.code))
    return fail("Document or provider changed. Refresh before retrying.", 409);
  return handleApiError(error);
}

export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(), scope = scopeFor(request);
    if (!actor || !scope) return fail("Not found", 404);
    const parent = await authorizedParent(prisma, scope, actor, "read");
    if (!parent) return fail("Not found", 404);
    if (new URL(request.url).searchParams.get("download") !== "1") {
      const document = await prisma.providerCredentialDocument.findUnique({ where: whereFor(scope), select: docSelect });
      return ok(metadata(scope, document, parent.updatedAt));
    }
    const document = await prisma.providerCredentialDocument.findUnique({ where: whereFor(scope),
      select: { ...docSelect, bytes: true } });
    if (!document) return fail("Not found", 404);
    if (document.sizeBytes !== document.bytes.byteLength || document.sha256 !== documentSha256(document.bytes))
      return fail("Document integrity check failed.", 503);
    const bytes = new Uint8Array(document.bytes);
    return new Response(bytes.buffer, { headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="provider-certificate.pdf"',
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer"
    } });
  } catch (error) { return errorResponse(error); }
}

async function mutate(request: Request, action: "upload" | "remove") {
  try {
    const actor = await getCurrentUser(), scope = scopeFor(request);
    if (!actor || !scope) return fail("Not found", 404);
    const parent = await authorizedParent(prisma, scope, actor, action);
    if (!parent) return fail("Not found", 404);
    const expected = revision(request);
    if (!expected) return fail("A current provider revision is required.", 422);
    if (parent.updatedAt.getTime() !== expected.getTime()) return fail("Provider changed. Refresh before saving.", 409);
    let bytes: Uint8Array<ArrayBuffer> | null = null;
    if (action === "upload") {
      if (!providerDocumentIntakeEnabled()) return fail("Private certificate intake is not available.", 503);
      if (request.headers.get("x-provider-document-consent") !== PROVIDER_DOCUMENT_CONSENT)
        return fail("Certificate-sharing consent is required.", 422);
      const limit = await rateLimit("provider-certificate:" + actor.id, 5, 86400);
      if (!limit.allowed) return fail("Too many certificate submissions. Try later.", 429);
      bytes = await readProviderPdf(request);
      const verdict = await scanProviderPdf(bytes);
      if (verdict === "infected") return fail("Certificate was rejected by security screening.", 422);
      if (verdict !== "clean") return fail("Certificate security screening is unavailable. Nothing was saved.", 503);
    }
    const hash = bytes ? documentSha256(bytes) : null;
    const result = await prisma.$transaction(async tx => {
      const fresh = await authorizedParent(tx, scope, actor, action);
      if (!fresh) return { kind: "missing" } as const;
      if (fresh.updatedAt.getTime() !== expected.getTime()) return { kind: "conflict" } as const;
      const existing = await tx.providerCredentialDocument.findUnique({ where: whereFor(scope), select: docSelect });
      if (action === "remove" && !existing) return { kind: "missing" } as const;
      const updatedAt = nextProviderReviewRevision(fresh.updatedAt);
      // Evidence modifications invalidate the old review. No historical booking,
      // user identity, role, or payment is changed.
      const changed = fresh.kind === "pandit"
        ? await tx.pujaPartner.updateMany({ where: { id: scope.id, updatedAt: expected },
            data: { updatedAt, reviewStatus: "PENDING", reviewedAt: null, reviewedById: null, reviewNote: null } })
        : await tx.astrologerProfile.updateMany({ where: { id: scope.id, updatedAt: expected },
            data: { updatedAt, status: "PENDING_REVIEW", approvedAt: null, rejectedAt: null, rejectionReason: null,
              ...(credentialState(fresh.certificates).evidence ? { certificates: {
                evidence: credentialState(fresh.certificates).evidence, reviewStatus: "PENDING",
                reviewedAt: null, reviewedBy: null, submittedAt: updatedAt.toISOString()
              } as Prisma.InputJsonObject } : {}) } });
      if (changed.count !== 1) return { kind: "conflict" } as const;
      let document = null;
      if (action === "remove") {
        await tx.providerCredentialDocument.delete({ where: whereFor(scope) });
      } else {
        if (!bytes || !hash) throw Error("Validated certificate unavailable");
        const content = { bytes, sha256: hash, sizeBytes: bytes.byteLength, updatedAt, consentVersion: PROVIDER_DOCUMENT_CONSENT, submittedById: actor.id, consentedAt: updatedAt, scanEngine: "ClamAV", scannedAt: updatedAt };
        document = await tx.providerCredentialDocument.upsert({
          where: whereFor(scope),
          create: { ...content, ...(scope.kind === "astrologer" ? { astrologerProfileId: scope.id } : { pujaPartnerId: scope.id }) },
          update: content, select: docSelect
        });
      }
      if (admin(actor)) await tx.adminActionLog.create({ data: {
        adminId: actor.id, action: action === "upload" ? "PROVIDER_CERTIFICATE_REPLACED" : "PROVIDER_CERTIFICATE_REMOVED",
        targetType: scope.kind === "pandit" ? "PujaPartner" : "AstrologerProfile", targetId: scope.id,
        metadata: { sha256: hash, previousSha256: existing?.sha256 ?? null, sizeBytes: bytes?.byteLength ?? null }
      } });
      return { kind: "saved", data: metadata(scope, document, updatedAt) } as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result.kind === "missing") return fail("Not found", 404);
    if (result.kind === "conflict") return fail("Provider changed. Refresh before saving.", 409);
    return ok({ recorded: true, ...result.data, reviewStatus: "PENDING" });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) { return mutate(request, "upload"); }
export async function DELETE(request: Request) { return mutate(request, "remove"); }
