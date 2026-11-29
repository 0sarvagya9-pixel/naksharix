import { redirect } from "next/navigation";
import { authNavigationHref } from "@/lib/auth/safe-redirect";

export default function AstrologerOnboardingPage() {
  redirect(authNavigationHref("/signup", "/astrologer/profile", "professional"));
}
