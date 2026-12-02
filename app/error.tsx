"use client";

import { Button } from "@/components/ui/button";
import { Section } from "@/components/section";

import { useLanguage } from "@/components/language-provider";
import { selectCopy } from "@/lib/i18n-copy";

const messages = {
  title: ["Something went wrong", "कुछ गड़बड़ हुई", "Kuch gadbad hui"],
  explanation: ["The request failed safely. Try again once more.", "अनुरोध सुरक्षित रूप से पूरा नहीं हो सका। कृपया फिर से कोशिश करें।", "Request surakshit tareeke se poori nahi ho saki. Dobara koshish karein."],
  retry: ["Retry", "फिर कोशिश करें", "Dobara koshish karein"],
} as const;

export default function ErrorPage({ reset }: { reset: () => void }) {
  const { locale } = useLanguage();
  const copy = selectCopy(messages, locale);
  return (
    <Section lang={locale === "hinglish" ? "hi-Latn" : locale}>
      <h1 className="text-4xl font-black">{copy.title}</h1>
      <p className="mt-3 naksh-muted-text">{copy.explanation}</p>
      <Button className="mt-6" onClick={reset}>{copy.retry}</Button>
    </Section>
  );
}
