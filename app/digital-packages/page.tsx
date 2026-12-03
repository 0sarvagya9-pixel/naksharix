import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/jwt";
import { Section } from "@/components/section";
import { DigitalPackageWorkspace } from "@/components/digital-package-workspace";
import { requestPackageDisplay } from "@/lib/localization/package-display";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { copy } = await requestPackageDisplay();
  return { title: copy.pageTitle + " | Naksharix", robots: { index: false, follow: false } };
}

export default async function DigitalPackagesPage() {
  if (!(await getCurrentUser())) redirect("/login?redirectTo=%2Fdigital-packages");
  const { copy, display, locale } = await requestPackageDisplay();
  const baseLang = locale === "hinglish" ? "hi-Latn" : locale;
  return (
    <Section className="max-w-6xl">
      <div className="rounded-3xl bg-[#fff8ee] p-5 text-[#35242b] sm:p-8">
        <h1 lang={display?.labels.pageTitle ? display.code : baseLang} className="font-cinzel text-3xl font-black text-[#70283d] sm:text-4xl">{copy.pageTitle}</h1>
        <p lang={baseLang} dir="ltr" className="mt-3 mb-6 max-w-3xl leading-7">{copy.introduction}</p>
        <DigitalPackageWorkspace display={display} />
      </div>
    </Section>
  );
}
