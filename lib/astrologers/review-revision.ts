import "server-only";

// Prisma timestamps are millisecond precision. A distinct, monotonic revision
// is required even for two administrator actions in the same clock tick.
export function nextProviderReviewRevision(previous: Date, now = Date.now()): Date {
  if (!Number.isFinite(previous.getTime()) || !Number.isFinite(now)) throw new Error("Invalid review revision");
  return new Date(Math.max(now, previous.getTime() + 1));
}
