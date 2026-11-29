import { fail } from "@/lib/api";
import { authNavigationHref } from "@/lib/auth/safe-redirect";

// Registration must use the shared signup quota, transactional profile/OTP
// creation and email verification. Never revive the former session-issuing path.
export function POST() {
  return fail(
    "This onboarding endpoint is no longer available. Create and verify your professional account using the signup flow, then complete your profile for review.",
    410,
    {
      code: "LEGACY_ONBOARDING_RETIRED",
      signupPath: authNavigationHref("/signup", "/astrologer/profile", "professional"),
      signupEndpoint: "/api/auth/signup"
    }
  );
}
