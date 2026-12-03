import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const action = "analytics.onboarding.aggregate";
const dayMs = 86400000;
function measurementAllowed(request: Request) {
  return process.env.FIRST_PARTY_ANALYTICS_DISABLED !== "true" &&
    request.headers.get("dnt") !== "1" && request.headers.get("sec-gpc") !== "1";
}

function signature(userId: string, day: string) {
  return createHmac("sha256", env.JWT_SECRET).update("onboarding-cohort-v1\0" + day + "\0" + userId).digest("hex");
}

async function expireOldCounts() {
  await prisma.auditLog.deleteMany({ where: { action, createdAt: { lt: new Date(Date.now() - 90 * dayMs) } } });
}

export async function beginOnboardingMeasurement(request: Request, consent: boolean | undefined, userId: string) {
  if (consent !== true || !measurementAllowed(request)) return;
  const day = new Date().toISOString().slice(0, 10);
  const id = "fpa:onboarding:" + day;
  try {
    await expireOldCounts();
    await prisma.$executeRaw`
      INSERT INTO "AuditLog" (id, action, "targetType", "targetId", metadata, "createdAt")
      VALUES (${id}, ${action}, 'signup_cohort', ${day}, '{"started":1,"verified":0}'::jsonb, NOW())
      ON CONFLICT (id) DO UPDATE SET metadata = jsonb_set("AuditLog".metadata, '{started}',
        to_jsonb(("AuditLog".metadata->>'started')::bigint + 1))`;
    return day + "." + signature(userId, day);
  } catch { /* Optional analytics must never change a successful signup. */ }
}

export async function completeOnboardingMeasurement(request: Request, userId: string, receipt?: string) {
  if (!receipt || !measurementAllowed(request)) return;
  const match = /^(\d{4}-\d{2}-\d{2})\.([a-f0-9]{64})$/.exec(receipt);
  if (!match) return;
  const day = match[1];
  const age = Date.now() - Date.parse(day);
  if (!Number.isFinite(age) || age < 0 || age >= 7 * dayMs) return;
  if (!timingSafeEqual(Buffer.from(match[2], "hex"), Buffer.from(signature(userId, day), "hex"))) return;
  try {
    await prisma.$executeRaw`
      UPDATE "AuditLog" SET metadata = jsonb_set(metadata, '{verified}', to_jsonb((metadata->>'verified')::bigint + 1))
      WHERE id = ${"fpa:onboarding:" + day} AND action = ${action}
        AND (metadata->>'verified')::bigint < (metadata->>'started')::bigint`;
  } catch { /* Authentication takes precedence over optional measurement. */ }
}

export async function onboardingCohortSummary() {
  await expireOldCounts();
  const rows = await prisma.$queryRaw<Array<{ started: number; verified: number }>>`
    SELECT COALESCE(SUM((metadata->>'started')::int), 0)::int AS started,
           COALESCE(SUM((metadata->>'verified')::int), 0)::int AS verified
    FROM "AuditLog" WHERE action = ${action}
      AND "targetId" >= TO_CHAR((NOW() AT TIME ZONE 'UTC')::date - 29, 'YYYY-MM-DD')`;
  const { started, verified } = rows[0];
  return { source: "consented_password_signup_cohort_v1", signupWindowDays: 30, verificationWindowDays: 7,
    started, verified, conversionRate: started ? verified / started : null };
}
