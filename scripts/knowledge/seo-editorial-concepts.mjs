/** Keep newly authored public articles in the canonical source registry. */
import assert from "node:assert/strict";

export function additionalEditorialConcepts({load, read, establishedIds}) {
  const evidence = "lib/blog-content.ts", consumer = "app/blog/[slug]/page.tsx";
  const manifest = "docs/seo-owned-education-sources.json";
  const {blogPosts} = load(evidence);
  const renderer = read(consumer);
  assert(renderer.includes("const post = getBlogPost(slug);") && renderer.includes("if (!post) notFound();")
    && renderer.includes("{post.title}</h1>") && renderer.includes("post.sections.map")
    && renderer.includes("part.paragraphs.map") && renderer.includes('inLanguage: "en"'), "Authored article consumer changed");
  const newPosts = blogPosts.filter(post => !establishedIds.has("article:" + post.slug));
  if (!newPosts.length) return [];
  const review = JSON.parse(read(manifest));
  return newPosts.map(post => {
    const path = "/blog/" + post.slug;
    assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(post.slug) && post.title.trim() && post.description.trim()
      && post.body.trim() && post.sections.length && post.sections.every(section => section.heading.trim()
        && section.paragraphs.length && section.paragraphs.every(text => text.trim())), "Incomplete authored article");
    const record = review.entries.find(entry => entry.path === path);
    assert(record?.sources?.length && record.interpretationLimits?.trim(), "New article requires its source and scope record");
    assert(record.sources.every(source => new URL(source.url).protocol === "https:" && source.supports.trim()),
      "New article has unresolved provenance");
    return {id: "article:" + post.slug, kind: "education", label: post.title, evidence,
      availability: "indexed_source", targets: {en: path}, parent: "page:blog", registryStatus: "active",
      attributes: {path, language: "en", sourceURLs: record.sources.map(source => source.url),
        interpretationLimits: record.interpretationLimits},
      sourceDependencies: [consumer, manifest, "scripts/knowledge/seo-editorial-concepts.mjs"]};
  });
}
