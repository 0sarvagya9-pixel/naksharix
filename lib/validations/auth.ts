import { z } from "zod";
import { isUnchangedCredential } from "@/lib/security/sanitize";

export const signupSchema = z.object({
  onboardingMeasurement: z.boolean().optional().catch(undefined),
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(72).refine(value => new TextEncoder().encode(value).length <= 72, "Use a password of at most 72 UTF-8 bytes.").refine(isUnchangedCredential, "Avoid leading/trailing whitespace or markup patterns in a new password."),
  locale: z.enum(["en", "hi", "hinglish"]).default("en"),
  role: z.enum(["USER", "ASTROLOGER", "CONSULTANT"]).default("USER")
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(120),
  roleIntent: z.enum(["USER", "ASTROLOGER"]).default("USER"),
  loginMode: z.enum(["USER", "ASTROLOGER", "CONSULTANT", "ADMIN"]).default("USER")
});

export const otpSchema = z.object({
  destination: z.string().min(5),
  purpose: z.enum(["EMAIL_VERIFY", "PHONE_VERIFY", "PASSWORD_RESET"]),
  code: z.string().length(6)
});