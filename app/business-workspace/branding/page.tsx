import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/jwt";
import { normalizeLocale } from "@/lib/i18n";
import { Section } from "@/components/section";
import { BusinessBrandingWorkspace } from "@/components/business-branding-workspace";
import { r31WorkspaceCopy } from "@/lib/business-integrations/white-label/workspace-copy";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const locale = normalizeLocale((await cookies()).get("naksharix-language")?.value);
  return { title: r31WorkspaceCopy[locale].title + " | Naksharix", robots: { index: false, follow: false } };
}
export default async function Page() {
  if (!await getCurrentUser()) redirect("/login?redirectTo=%2Fbusiness-workspace%2Fbranding");
  return <Section className="max-w-6xl"><BusinessBrandingWorkspace /></Section>;
}
