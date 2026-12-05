import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { fail, handleApiError, ok, validateJson } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db";
import { nextProviderReviewRevision } from "@/lib/astrologers/review-revision";

const schema = z.object({
  profileId: z.string().min(1).max(120),
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  action: z.enum(["APPROVE", "REJECT", "PENDING"]),
  reason: z.string().trim().max(500).optional()
}).strict();

export async function POST(request: NextRequest) {
  try {
    const admin = await getCurrentUser();
    if (!admin || !["ADMIN", "SUPER_ADMIN"].includes(admin.role)) return fail("Unauthorized", 403);
    const input = await validateJson(request, schema);
    const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
    const result = await prisma.$transaction(async tx => {
      const existing = await tx.astrologerProfile.findUnique({
        where: { id: input.profileId },
        select: { id: true, status: true, updatedAt: true,
          user: { select: { role: true, emailVerified: true, emailVerifiedAt: true } } }
      });
      if (!existing) return { kind: "missing" } as const;
      if (existing.updatedAt.getTime() !== expectedUpdatedAt.getTime()) return { kind: "conflict" } as const;
      // Marketplace approval is distinct from professional document review.
      // Do not approve an unverified or no-longer-professional account.
      if (input.action === "APPROVE" &&
          (!["ASTROLOGER", "CONSULTANT"].includes(existing.user.role) ||
           !(existing.user.emailVerified || existing.user.emailVerifiedAt))) {
        return { kind: "unverified" } as const;
      }
      const updatedAt = nextProviderReviewRevision(existing.updatedAt);
      const data = input.action === "APPROVE"
        ? { status: "APPROVED" as const, approvedAt: updatedAt, rejectedAt: null, rejectionReason: null }
        : input.action === "REJECT"
        ? { status: "REJECTED" as const, rejectedAt: updatedAt, approvedAt: null, rejectionReason: input.reason || "Rejected by admin" }
        : { status: "PENDING_REVIEW" as const, approvedAt: null, rejectedAt: null, rejectionReason: null };
      const saved = await tx.astrologerProfile.updateMany({
        where: { id: existing.id, updatedAt: expectedUpdatedAt }, data: { ...data, updatedAt }
      });
      if (saved.count !== 1) return { kind: "conflict" } as const;
      await tx.adminActionLog.create({
        data: {
          adminId: admin.id,
          action: input.action === "APPROVE" ? "APPROVE_ASTROLOGER_PROFILE" : input.action === "REJECT" ? "REJECT_ASTROLOGER_PROFILE" : "PENDING_ASTROLOGER_PROFILE",
          targetType: "AstrologerProfile", targetId: existing.id,
          metadata: { previous: existing.status, decision: data.status, reason: input.reason ?? null, expectedUpdatedAt: input.expectedUpdatedAt }
        }
      });
      return { kind: "saved", profile: { id: existing.id, status: data.status, updatedAt } } as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result.kind === "missing") return fail("Astrologer profile not found", 404);
    if (result.kind === "conflict") return fail("Profile changed. Refresh and review before saving.", 409);
    if (result.kind === "unverified") return fail("A verified professional account is required before approval.", 422);
    return ok({ profile: result.profile });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")
      return fail("Profile changed concurrently. Refresh and review before saving.", 409);
    return handleApiError(error);
  }
}
