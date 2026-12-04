import { calculationContractHeaders } from "@/lib/astrology/calculation-contract";
import { NextRequest } from "next/server";
import { z } from "zod";
import { birthCoordinatesShape } from "@/lib/validations/birth-input";
import { fail, handleApiError, ok } from "@/lib/api";
import { normalizeBirthDate, parseTimezoneOffsetToHours } from "@/lib/astrology/own-engine/time";
import { calculatePremiumPanchang } from "@/lib/astrology/premium-engine/panchang";
import { getRequestIp, rateLimitResponse } from "@/lib/security/rate-limit";

const querySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(date => {
    try { return normalizeBirthDate(date) === date; } catch { return false; }
  }, "Use a supported calendar date."),
  ...birthCoordinatesShape,
  timezone: z.string().min(1).max(100).regex(/^(?:[+-]\d{2}:\d{2}|[A-Za-z][A-Za-z0-9_+./-]*)$/, "Use a UTC offset or IANA timezone."),
  place: z.string().min(2).max(120).optional()
}).superRefine(({date, timezone}, ctx) => {
  try {
    parseTimezoneOffsetToHours(timezone, date, "12:00");
  } catch {
    ctx.addIssue({code: "custom", path: ["timezone"], message: "Use a valid timezone for this calendar date."});
  }
});

export async function GET(request: NextRequest) {
  try {
    const limited = rateLimitResponse("panchang-api", getRequestIp(request), 60, 60_000);
    if (limited) return limited;
    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = querySchema.safeParse(params);
    if (!parsed.success) {
      return fail("Valid date, latitude, longitude, and timezone are required for Panchang calculation.", 422, parsed.error.flatten());
    }

    const panchang = calculatePremiumPanchang({...parsed.data, includeLunarTransitions: true});
    if (panchang.metadata.missingFields.length) {
      return fail("Panchang calculation is incomplete for the selected location/date.", 422, {
        missingFields: panchang.metadata.missingFields
      });
    }

    return ok({ panchang }, { headers: calculationContractHeaders(panchang) });
  } catch (error) {
    return handleApiError(error);
  }
}
