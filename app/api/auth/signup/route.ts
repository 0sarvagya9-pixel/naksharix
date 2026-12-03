import { beginOnboardingMeasurement } from "@/lib/analytics/onboarding";
import { authErrorResponses } from "@/lib/auth/api-error-language";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ok, validateJson } from "@/lib/api";
import { signupSchema } from "@/lib/validations/auth";
import { hashPassword } from "@/lib/auth/password";
import { slugify } from "@/lib/utils";
import {
  deliverEmailVerificationOtp,
  normalizeAuthEmail,
  prepareEmailVerificationOtp,
  replaceEmailVerificationOtpRecord
} from "@/lib/auth/otp-service";
import { claimPublicAuthQuota, trustedPublicClientIp } from "@/lib/auth/public-quota";

export async function POST(request: NextRequest) {
  const { fail, handleApiError } = authErrorResponses(request);
  try {
    const signupAllowed = await claimPublicAuthQuota({
      scope: "signup-ip",
      key: trustedPublicClientIp(request),
      limit: 5,
      windowSeconds: 3600
    });

    if (!signupAllowed) {
      return fail(
        "Too many signup attempts. Please try again later.",
        429
      );
    }

    const body = await validateJson(request, signupSchema, ["password"]);
    const email = normalizeAuthEmail(body.email);

    const existing = await prisma.user.findFirst({
      where: {
        email: {
          equals: email,
          mode: "insensitive"
        }
      },
      select: {
        id: true
      }
    });

    if (existing) {
      return fail("Email is already registered", 409);
    }

    const passwordHash = await hashPassword(body.password);
    const preparedOtp = prepareEmailVerificationOtp(email);

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email,
          name: body.name,
          locale: body.locale,
          role: body.role,
          passwordHash,
          referralCode: `${slugify(body.name).slice(0, 12)}-${Math.random()
            .toString(36)
            .slice(2, 7)}`
        }
      });

      if (body.role === "ASTROLOGER") {
        await tx.astrologerProfile.create({
          data: {
            userId: createdUser.id,
            displayName: body.name,
            specialization: "Vedic Astrology",
            experienceYears: 0,
            languages: ["Hindi", "English"],
            consultationPrice: 0,
            bio: "",
            status: "PENDING_REVIEW",
            availabilityStatus: "OFFLINE"
          }
        });
      } else if (body.role === "CONSULTANT") {
        await tx.consultantProfile.create({
          data: {
            userId: createdUser.id,
            displayName: body.name,
            specialization: "Spiritual Consultant",
            experienceYears: 0,
            languages: ["Hindi", "English"],
            consultationPrice: 0,
            bio: "",
            status: "PENDING_REVIEW",
            availabilityStatus: "OFFLINE"
          }
        });
      }

      await replaceEmailVerificationOtpRecord(tx, {
        userId: createdUser.id,
        email,
        codeHash: preparedOtp.codeHash,
        expiresAt: preparedOtp.expiresAt
      });

      return createdUser;
    });

    const delivery = await deliverEmailVerificationOtp({
      email: user.email,
      name: user.name,
      locale: user.locale,
      code: preparedOtp.code
    });

    const onboardingReceipt = await beginOnboardingMeasurement(request, body.onboardingMeasurement, user.id);

    return ok(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role
        },
        ...(onboardingReceipt ? { onboardingReceipt } : {}),
        verificationRequired: true,
        deliverySent: delivery.sent
      },
      { status: 201 }
    );
  } catch (error) {
    // A concurrent signup may commit after the preflight read. Only the
    // unique email conflict has the same public outcome as an existing user.
    const conflict = error as { code?: unknown; meta?: { target?: unknown } } | null;
    if (conflict?.code === "P2002" && Array.isArray(conflict.meta?.target) &&
        conflict.meta.target.length === 1 && conflict.meta.target[0] === "email") {
      return fail("Email is already registered", 409);
    }
    return handleApiError(error);
  }
}
