import { editorialRevision } from "@/lib/seo-revisions";
import { CompareReports } from "@/components/report-reading-guide";
import { answerAnchor } from "@/lib/search/answer-anchor";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Section } from "@/components/section";
import { JsonLd } from "@/components/seo/json-ld";
import { SeoInternalLinks } from "@/components/seo/internal-links";
import { getBlogPost, blogPosts, chartTermExamples } from "@/lib/blog-content";
import { findHindiBlogGuide } from "@/lib/blog-guides-hi";
import { languagePreviewEnabled } from "@/lib/localization/preview-availability";
import { seo } from "@/lib/seo";
import { env } from "@/lib/env";
import { canonicalSeoOrigin } from "@/lib/seo-origin";

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return {};
  return seo({
    title: post.title,
    description: post.description,
    path: `/blog/${slug}`,
    keywords: [...post.tags],
    type: "article"
  });
}

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) notFound();

  const termExample = chartTermExamples.find(example => example.slug === slug);

  // JSON-LD must use the same www origin as the page canonical and sitemap,
  // not the operational URL used for authentication/payment integrations.
  const origin = canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL);
  const revision = editorialRevision("/blog/" + slug);
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    inLanguage: "en",
    isAccessibleForFree: true,
    articleSection: post.sections.map(section => section.heading),
    author: { "@type": "Organization", name: "Naksharix", url: origin + "/about" },
    ...(revision ? { dateModified: revision } : {}),
    publisher: {
      "@type": "Organization",
      name: "Naksharix",
      logo: { "@type": "ImageObject", url: `${origin}/logo.svg` }
    },
    mainEntityOfPage: `${origin}/blog/${slug}`
  };

  return (
    <Section className="max-w-3xl">
      <JsonLd id={`article-schema-${slug}`} data={articleSchema} />
      <nav aria-label="Breadcrumb" className="text-sm naksh-muted-text">
        <Link href="/">Home</Link><span aria-hidden="true"> / </span>
        <Link href="/blog">Free guides</Link><span aria-hidden="true"> / </span>
        <span aria-current="page">{post.title}</span>
      </nav>
      {/* A cross-language document needs fresh request-scoped root layout data. */}
      {languagePreviewEnabled() && findHindiBlogGuide(slug) && (
        <p className="mt-4 text-sm"><a href={`/hi/blog/${slug}`} lang="hi" hrefLang="hi" className="underline underline-offset-4">यह लेख हिंदी में पढ़ें</a></p>
      )}
      <article className="mt-8">
        <Link href={`/blog/category/${post.category}`} className="text-sm font-semibold uppercase tracking-[0.18em] text-[#9c5d18] underline">
          {post.category}
        </Link>
        <h1 className="mt-3 text-balance text-4xl font-black">{post.title}</h1>
        <p className="mt-3 text-sm leading-6 naksh-muted-text">
          By <Link href="/about" className="underline">Naksharix</Link>
          {revision && <> · Updated <time dateTime={revision}>{new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(revision))}</time></>}
          {" · "}<Link href="/contact" className="underline">Suggest a correction</Link>
        </p>
        <p className="mt-5 text-lg leading-8 naksh-muted-text">{post.body}</p>
        {termExample && (
          <section id={answerAnchor(termExample.heading)} className="mt-7 rounded-2xl border border-[#D4AF37]/25 p-6">
            <h2 className="font-cinzel text-xl font-bold">{termExample.heading}</h2>
            <p className="mt-3 leading-8 naksh-muted-text">{termExample.answer}</p>
            {slug === "lagna-vs-rashi" && <dl className="mt-4 grid gap-4 rounded-xl border border-[#d9c8b6] p-4 sm:grid-cols-2">
              <div><dt className="font-bold">Lagna · Libra</dt><dd>Sign rising on the eastern horizon. <Link className="underline" href="/free-calculators/lagna-calculator">Check your Lagna</Link></dd></div>
              <div><dt className="font-bold">Janma Rashi · Taurus</dt><dd>Sign occupied by the Moon. <Link className="underline" href="/free-calculators/moon-sign-calculator">Check your Moon sign</Link></dd></div>
            </dl>}
            {slug === "lagna-vs-rashi" && <Link href="/zodiac#rashi-practice" className="mt-3 inline-block underline">Try the two longitudes in the Rashi table</Link>}
            {slug === "lagna-vs-rashi" && <p className="mt-3">
              Compare <Link className="underline" href="/zodiac/libra">Tula (Libra)</Link> and <Link className="underline" href="/zodiac/taurus">Vrishabha (Taurus)</Link> in the <Link href="/zodiac#rashi-reference" className="underline">Hindi and English Rashi table</Link>.
            </p>}
            <Link href={termExample.link.href} className="mt-3 inline-block font-semibold underline underline-offset-4">{termExample.link.label}</Link>
          </section>
        )}
        <div className="mt-9 space-y-9">
          {post.sections.map((part) => (
            <section id={answerAnchor(part.heading)} key={part.heading} aria-label={part.heading}>
              <h2 className="font-cinzel text-2xl font-bold">{part.heading}</h2>
              {part.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-4 leading-8 naksh-muted-text">{paragraph}</p>
              ))}
            </section>
          ))}
        </div>
        <aside className="mt-10 rounded-2xl border border-[#D4AF37]/25 p-6" aria-label="Related resources">
          <h2 className="font-cinzel text-xl font-bold">Explore related resources</h2>
          <p className="mt-2 text-sm naksh-muted-text">Continue learning with practical examples. Reading this guide does not require a purchase.</p>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            {post.related.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="font-semibold underline underline-offset-4">{item.label}</Link>
                {item.href.startsWith("/shop") ? <span className="ml-2 text-sm naksh-muted-text">— Shop catalogue (optional purchase)</span> :
                  item.href.startsWith("/reports") ? <span className="ml-2 text-sm naksh-muted-text">— Paid reports (optional purchase)</span> :
                  item.href === "/pujas" ? <span className="ml-2 text-sm naksh-muted-text">— Current service availability</span> : null}
              </li>
            ))}
          </ul>
        </aside>
        <p className="mt-7 text-sm leading-7 naksh-muted-text">
          These are educational descriptions of traditional practices, not verified predictions.
          For medical, legal or financial decisions, rely on qualified professional advice.
        </p>
        {slug === "kaal-sarp-dosha-rule" && <CompareReports ids={["manglik-kaal-sarp-report","rahu-ketu-report"]}>Choose a rule assessment for a specific chart check or a node timeline to compare dates.</CompareReports>}
        {slug === "lo-shu-grid-beginners" && <CompareReports ids={["numerology-lo-shu-report","name-correction-report"]}>A grid uses birth digits. A spelling comparison uses the letters of two proposed names.</CompareReports>}
        {slug === "vimshottari-dasha-timeline" && <CompareReports ids={["yearly-horoscope-report","fortune-report"]}>Compare a twelve-month timeline with a reading that also includes name and number calculations.</CompareReports>}
      </article>
      <SeoInternalLinks title="Continue your astrology journey" />
    </Section>
  );
}
