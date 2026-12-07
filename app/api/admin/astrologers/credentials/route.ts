import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { fail, handleApiError, ok, validateJson } from "@/lib/api";
import { getAdminApiUser } from "@/lib/auth/roles";
import { prisma } from "@/lib/db";
import { credentialState } from "@/lib/astrologers/credentials";
import { nextProviderReviewRevision } from "@/lib/astrologers/review-revision";

const schema = z.object({
  profileId: z.string().min(1).max(120),
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  decision: z.enum(["DOCUMENTS_REVIEWED", "REJECTED"]),
  note: z.string().trim().min(5).max(300)
}).strict();

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminApiUser();
    if (!admin) return fail("Not found", 404);
    const input = await validateJson(request, schema);
    const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
    const result = await prisma.$transaction(async tx => {
      const profile = await tx.astrologerProfile.findUnique({
        where: { id: input.profileId }, select: { id: true, certificates: true, updatedAt: true }
      });
      if (!profile) return { kind: "missing" } as const;
      if (profile.updatedAt.getTime() !== expectedUpdatedAt.getTime()) return { kind: "conflict" } as const;
      const state = credentialState(profile.certificates);
      if (!state.evidence) return { kind: "missing" } as const;
      const updatedAt = nextProviderReviewRevision(profile.updatedAt);
      const saved = await tx.astrologerProfile.updateMany({
        where: { id: profile.id, updatedAt: expectedUpdatedAt },
        data: { updatedAt, certificates: {
          evidence: state.evidence, reviewStatus: input.decision,
          reviewedAt: updatedAt.toISOString(), reviewedBy: admin.id
        } as Prisma.InputJsonObject }
      });
      if (saved.count !== 1) return { kind: "conflict" } as const;
      await tx.adminActionLog.create({
        data: {
          adminId: admin.id, action: "REVIEW_ASTROLOGER_CREDENTIAL_DOCUMENT",
          targetType: "AstrologerProfile", targetId: profile.id,
          metadata: { previous: state.reviewStatus, decision: input.decision, note: input.note, expectedUpdatedAt: input.expectedUpdatedAt }
        }
      });
      return { kind: "saved", updatedAt } as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result.kind === "missing") return fail("Profile or evidence not found", 404);
    if (result.kind === "conflict") return fail("Credential record changed. Refresh and review before saving.", 409);
    return ok({ recorded: true, profileId: input.profileId, decision: input.decision, updatedAt: result.updatedAt });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")
      return fail("Credential record changed while reviewing. Refresh and review before saving.", 409);
    return handleApiError(error);
  }
}
