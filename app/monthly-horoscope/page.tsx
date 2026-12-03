import type { Metadata } from "next";
import { HoroscopePageShell } from "@/components/horoscope/horoscope-page-shell";
import { horoscopePageConfig } from "@/lib/horoscope/constants";
import { growthPages } from "@/lib/growth-pages";
import { seo } from "@/lib/seo";

const page = horoscopePageConfig.monthly;
export const metadata: Metadata = seo({ title: page.metadata.title, description: page.metadata.description, path: page.path, keywords: page.metadata.keywords });
export default function MonthlyHoroscopePage() { return <HoroscopePageShell kind="monthly" questions={growthPages["monthly-horoscope"].faqs} />; }
