import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Section } from "@/components/section";
import { JsonLd } from "@/components/seo/json-ld";
import { findHindiBlogGuide } from "@/lib/blog-guides-hi";
import { env } from "@/lib/env";
import { languagePreviewEnabled } from "@/lib/localization/preview-availability";
import { seo } from "@/lib/seo";
import { canonicalSeoOrigin } from "@/lib/seo-origin";

type ArticleRequest = { params: Promise<{ slug: string }> };

// Availability is deployment-specific and the page inherits request-specific layout data.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: ArticleRequest): Promise<Metadata> {
  const { slug } = await params;
  const guide = languagePreviewEnabled() && findHindiBlogGuide(slug);
  if (!guide) notFound();
  return {
    ...seo({ title: guide.title, description: guide.description, path: `/hi/blog/${slug}`, keywords: [...guide.tags], type: "article" }),
    robots: { index: false, follow: false },
  };
}

export default async function HindiBlogArticle({ params }: ArticleRequest) {
  const { slug } = await params;
  const guide = languagePreviewEnabled() && findHindiBlogGuide(slug);
  if (!guide) notFound();
  const origin = canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL);
  return (
    <Section lang="hi" className="max-w-3xl">
      <JsonLd id={`hi-article-${slug}`} data={{
        "@context": "https://schema.org", "@type": "Article",
        headline: guide.title, description: guide.description, inLanguage: "hi",
        isAccessibleForFree: true, mainEntityOfPage: `${origin}/hi/blog/${slug}`,
        author: { "@type": "Organization", name: "Naksharix" },
      }} />
      <nav aria-label="लेख की भाषा और मुख्य पृष्ठ" className="flex flex-wrap gap-5 text-sm underline underline-offset-4">
        <Link href="/hi">मुख्य पृष्ठ</Link>
        {/* Native navigation resets the cached App Router root language on locale boundaries. */}
        <a href={`/blog/${slug}`} hrefLang="en" lang="en">Read in English</a>
      </nav>
      <article className="mt-8">
        <h1 className="text-balance text-4xl font-black">{guide.title}</h1>
        <p className="mt-5 text-lg leading-8">{guide.body}</p>
        {guide.sections.map(({ heading, paragraphs }) => (
          <section key={heading} className="mt-9">
            <h2 className="text-2xl font-bold">{heading}</h2>
            {paragraphs.map((paragraph) => <p key={paragraph} className="mt-4 leading-8">{paragraph}</p>)}
          </section>
        ))}
        <aside className="mt-10 rounded-2xl border border-[#D4AF37]/25 p-6">
          <h2 className="text-xl font-bold">आगे पढ़ें</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            {guide.related.map(({ href, label }) => <li key={href}><Link href={href} className="underline underline-offset-4">{label}</Link></li>)}
          </ul>
        </aside>
      </article>
    </Section>
  );
}
