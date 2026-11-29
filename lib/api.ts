import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { logger } from "@/lib/monitoring/logger";
import { isTransientDatabaseError } from "@/lib/db-transient";
import { sanitizeInput, isUnchangedCredential } from "@/lib/security/sanitize";

export type ApiResult<T> = { data: T } | { error: string; details?: unknown };

/** A client body parsing failure, distinct from an application SyntaxError. */
export class InvalidJsonBodyError extends Error {
  constructor() {
    super("Request body must be valid JSON.");
    this.name = "InvalidJsonBodyError";
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  const response = NextResponse.json<ApiResult<T>>({ data }, init);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export function fail(message: string, status = 400, details?: unknown) {
  const response = NextResponse.json<ApiResult<never>>({ error: message, details }, { status });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export async function validateJson<TSchema extends z.ZodTypeAny>(request: Request, schema: TSchema, unchangedCredentialFields: readonly string[] = []): Promise<z.infer<TSchema>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new ZodError([
      {
        code: "custom",
        path: ["headers", "content-type"],
        message: "Content-Type must be application/json"
      }
    ]);
  }
  let raw: unknown;
  try {
    raw = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw new InvalidJsonBodyError();
    throw error;
  }
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const field of unchangedCredentialFields) {
      if (Object.prototype.hasOwnProperty.call(raw, field) && !isUnchangedCredential((raw as Record<string, unknown>)[field])) {
        throw new ZodError([{code:"custom",path:[field],message:"Choose a password that is not altered by legacy input normalization."}]);
      }
    }
  }
  const body = sanitizeInput(raw);
  return schema.parse(body);
}

export function handleApiError(error: unknown) {
  if (error instanceof InvalidJsonBodyError) {
    return fail(error.message, 400);
  }
  if (error instanceof ZodError) {
    return fail("Validation failed", 422, error.flatten());
  }
  if (isTransientDatabaseError(error)) {
    // A gateway request may already be in flight; never assert that no money moved.
    logger.error("database_temporarily_unavailable", { name: error instanceof Error ? error.name : "unknown" });
    return fail("Service temporarily unavailable. Check your order or payment history before trying again.", 503);
  }
  logger.error("api_error", { name: error instanceof Error ? error.name : "unknown" });
  return fail("We could not complete that request right now. Please try again shortly.", 500);
}
