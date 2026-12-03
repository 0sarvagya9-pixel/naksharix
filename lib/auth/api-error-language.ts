import { ZodError } from "zod";
import { fail as apiFail, handleApiError as handleCommonError, InvalidJsonBodyError } from "@/lib/api";
import { normalizeLocale } from "@/lib/i18n";
import { authFormCopy } from "@/lib/auth/auth-form-copy";
import { passwordRecoveryCopy } from "@/lib/auth/password-recovery-copy";
import { verificationCopy } from "@/lib/auth/verification-copy";

function withAuthCode(response: ReturnType<typeof apiFail>, code: string) {
  response.headers.set("X-Naksharix-Auth-Error", code);
  return response;
}

export function authErrorResponses(request: Request) {
  const cookie = request.headers.get("cookie")?.match(/(?:^|;\s*)naksharix-language=([^;]*)/);
  const locale = normalizeLocale(cookie?.[1]);
  const auth = authFormCopy[locale], recovery = passwordRecoveryCopy[locale], otp = verificationCopy[locale];
  const messages = {
    "Too many login attempts. Please try again soon.": ["RATE_LIMITED", auth.rate],
    "Invalid email or password": ["INVALID_CREDENTIALS", auth.credentials],
    "Email verification required": ["EMAIL_VERIFICATION_REQUIRED", auth.verifyRequired],
    "This email is not registered as an astrologer/consultant account.": ["ROLE_NOT_AVAILABLE", auth.role],
    "This email is registered as a user account. Continue as User or apply as an astrologer/consultant.": ["ROLE_NOT_AVAILABLE", auth.role],
    "Credentials changed. Sign in again.": ["SESSION_CHANGED", locale === "hi" ? "खाते की जानकारी बदल गई है। दोबारा साइन इन करें।" : "Account details badal gayi hain. Dobara sign in karein."],
    "Too many signup attempts. Please try again later.": ["RATE_LIMITED", auth.rate],
    "Email is already registered": ["EMAIL_ALREADY_REGISTERED", auth.existing],
    "Too many verification-code requests. Please try again later.": ["RATE_LIMITED", auth.rate],
    "Please wait before requesting another verification code.": ["OTP_RESEND_LIMITED", locale === "hi" ? "दूसरा सत्यापन कोड माँगने से पहले थोड़ी देर प्रतीक्षा करें।" : "Doosra verification code maangne se pehle thoda intezaar karein."],
    "Verification email delivery is temporarily unavailable.": ["OTP_DELIVERY_UNAVAILABLE", locale === "hi" ? "सत्यापन ईमेल अभी नहीं भेजा जा सका। बाद में फिर प्रयास करें।" : "Verification email abhi nahi bheja ja saka. Baad mein dobara try karein."],
    "Too many verification attempts. Please try again later.": ["RATE_LIMITED", auth.rate],
    "Too many verification attempts. Please request a new code later.": ["RATE_LIMITED", auth.rate],
    "Invalid or expired verification code.": ["INVALID_OR_EXPIRED_OTP", otp.verificationFailed],
    "Too many reset requests. Try again later.": ["RATE_LIMITED", recovery.rate],
    "Password reset email is temporarily unavailable.": ["RESET_DELIVERY_UNAVAILABLE", recovery.unavailable],
    "Too many attempts. Try again later.": ["RATE_LIMITED", recovery.rate],
    "This reset link is invalid, expired or already used.": ["INVALID_OR_EXPIRED_RESET", recovery.invalid]
  } as const;
  return {
    fail(message: keyof typeof messages, status: number, details?: unknown) {
      const [code, translation] = messages[message];
      return withAuthCode(apiFail(locale === "en" ? message : translation, status, details), code);
    },
    handleApiError(error: unknown) {
      if (error instanceof InvalidJsonBodyError) return withAuthCode(locale === "en" ? handleCommonError(error) : apiFail(auth.input, 400), "INVALID_JSON");
      if (error instanceof ZodError) {
        const fields: Record<string, string> = {
          name: auth.name, email: auth.email, code: otp.invalidCode, token: recovery.invalid,
          password: new URL(request.url).pathname.endsWith("/login") ? auth.loginPassword : auth.signupPassword
        };
        const response = locale === "en" ? handleCommonError(error) : apiFail(auth.input, 422, error.flatten(issue => fields[String(issue.path[0])] ?? auth.input));
        return withAuthCode(response, "INVALID_INPUT");
      }
      const response = handleCommonError(error);
      const localized = locale === "en" ? response : apiFail(response.status === 503 ? auth.unavailable : auth.failed, response.status);
      return withAuthCode(localized, response.status === 503 ? "SERVICE_UNAVAILABLE" : "INTERNAL_ERROR");
    }
  };
}
