import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { fail, handleApiError, ok, validateJson } from "@/lib/api";
import { getAdminApiUser } from "@/lib/auth/roles";
import { prisma } from "@/lib/db";
import { findPujaTopic } from "@/lib/puja/service-catalogue";

const createSchema = z.object({
  name: z.string().trim().min(3).max(100),
  region: z.string().trim().min(3).max(100),
  traditions: z.array(z.string().trim().min(2).max(80)).min(1).max(10),
  evidenceUrl: z.string().url().max(500).optional()
}).strict();
const reviewSchema = z.object({
  partnerId: z.string().min(1).max(120),
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  decision: z.enum(["VERIFIED", "REJECTED", "SUSPENDED"]),
  note: z.string().trim().min(5).max(300)
}).strict();
const amendmentSchema = createSchema.extend({
  action: z.literal("UPDATE_DETAILS"),
  partnerId: z.string().min(1).max(120),
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  evidenceUrl: z.string().url().max(500).nullable(),
  note: z.string().trim().min(5).max(300)
}).strict();
const partnerSelection = {
  id: true, name: true, region: true, traditions: true,
  evidenceUrl: true, reviewStatus: true, updatedAt: true
} as const;

function allowedEvidenceUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.port && url.hostname.includes(".") && !url.hostname.endsWith(".local");
  } catch { return false; }
}
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await getAdminApiUser();
    if (!admin) return fail("Not found", 404);
    const partners = await prisma.pujaPartner.findMany({
      orderBy: { createdAt: "desc" }, take: 100
    });
    return ok({ partners });
  } catch (error) { return handleApiError(error); }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminApiUser();
    if (!admin) return fail("Not found", 404);
    const input = await validateJson(request, createSchema);
    if (input.evidenceUrl && !allowedEvidenceUrl(input.evidenceUrl)) {
      return fail("Evidence must be a public HTTPS reference.", 422);
    }
    const partner = await prisma.pujaPartner.create({
      data: {
        name: input.name, region: input.region,
        traditions: [...new Set(input.traditions)],
        evidenceUrl: input.evidenceUrl || null,
        reviewStatus: "PENDING"
      }, select: partnerSelection
    });
    return ok({ partner }, { status: 201 });
  } catch (error) { return handleApiError(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await getAdminApiUser();
    if (!admin) return fail("Not found", 404);
    const input = await validateJson(request, z.union([reviewSchema, amendmentSchema]));
    if ("action" in input) {
      if (input.evidenceUrl && !allowedEvidenceUrl(input.evidenceUrl)) {
        return fail("Evidence must be a public HTTPS reference.", 422);
      }
      const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
      const facts = { name: input.name, region: input.region,
        traditions: [...new Set(input.traditions)], evidenceUrl: input.evidenceUrl };
      const result = await prisma.$transaction(async (tx) => {
        const existing = await tx.pujaPartner.findUnique({ where: { id: input.partnerId } });
        if (!existing) return { kind: "not_found" } as const;
        if (existing.updatedAt.getTime() !== expectedUpdatedAt.getTime()) return { kind: "conflict" } as const;
        const changedFields = (Object.keys(facts) as Array<keyof typeof facts>)
          .filter(key => JSON.stringify(existing[key]) !== JSON.stringify(facts[key]));
        if (!changedFields.length) return { kind: "unchanged" } as const;
        const updatedAt = new Date(Math.max(Date.now(), existing.updatedAt.getTime() + 1));
        const saved = await tx.pujaPartner.updateMany({
          where: { id: existing.id, updatedAt: expectedUpdatedAt },
          data: { ...facts, updatedAt, reviewStatus: "PENDING",
            reviewedAt: null, reviewedById: null, reviewNote: null }
        });
        if (saved.count !== 1) return { kind: "conflict" } as const;
        await tx.adminActionLog.create({ data: {
          adminId: admin.id, action: "PUJA_PARTNER_DETAILS_UPDATED",
          targetType: "PujaPartner", targetId: existing.id,
          metadata: {
            changedFields, note: input.note,
            previous: { name: existing.name, region: existing.region, traditions: existing.traditions,
              evidenceUrl: existing.evidenceUrl, reviewStatus: existing.reviewStatus,
              reviewedAt: existing.reviewedAt?.toISOString() ?? null,
              reviewedById: existing.reviewedById, reviewNote: existing.reviewNote,
              updatedAt: existing.updatedAt.toISOString() },
            current: { ...facts, reviewStatus: "PENDING", updatedAt: updatedAt.toISOString() }
          }
        } });
        const partner = await tx.pujaPartner.findUnique({ where: { id: existing.id }, select: partnerSelection });
        if (!partner) throw Error("Amended partner readback missing");
        return { kind: "updated", partner } as const;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      if (result.kind === "not_found") return fail("Partner not found", 404);
      if (result.kind === "conflict") return fail("Partner details changed. Refresh and review before saving.", 409);
      if (result.kind === "unchanged") return fail("Change at least one partner detail before saving.", 422);
      return ok({ recorded: true, partner: result.partner });
    }
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.pujaPartner.findUnique({
        where: { id: input.partnerId },
        select: { id: true, evidenceUrl: true, reviewStatus: true, traditions: true, updatedAt: true }
      });
      if (!existing) return "not_found" as const;
      const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
      if (existing.updatedAt.getTime() !== expectedUpdatedAt.getTime()) return "conflict" as const;
      if (input.decision === "VERIFIED" &&
          !existing.traditions.some(topicId => Boolean(findPujaTopic(topicId)))) {
        return "missing_topic_approval" as const;
      }
      if (input.decision === "VERIFIED" && !existing.evidenceUrl) {
        return "missing_evidence" as const;
      }
      const saved = await tx.pujaPartner.updateMany({
        where: { id: existing.id, updatedAt: expectedUpdatedAt },
        data: {
          reviewStatus: input.decision,
          reviewedAt: new Date(), reviewedById: admin.id,
          reviewNote: input.note,
          updatedAt: new Date(Math.max(Date.now(), existing.updatedAt.getTime() + 1))
        }
      });
      if (saved.count !== 1) return "conflict" as const;
      await tx.adminActionLog.create({
        data: {
          adminId: admin.id,
          action: "PUJA_PARTNER_REVIEW",
          targetType: "PujaPartner", targetId: existing.id,
          metadata: {
            previous: existing.reviewStatus,
            decision: input.decision,
            expectedUpdatedAt: input.expectedUpdatedAt
          }
        }
      });
      return "ok" as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result === "not_found") return fail("Partner not found", 404);
    if (result === "conflict") return fail("Partner details changed. Refresh and review before saving.", 409);
    if (result === "missing_evidence") return fail("Evidence required before review.", 422);
    if (result === "missing_topic_approval") return fail("Assign at least one exact supported Puja topic before verification.", 422);
    return ok({ recorded: true, partnerId: input.partnerId, reviewStatus: input.decision, expectedUpdatedAt: input.expectedUpdatedAt });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return fail("Another review changed this record. Retry.", 409);
    }
    return handleApiError(error);
  }
}
