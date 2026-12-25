import { getBlogPost } from "@/lib/blog-content";
import { getManualReport } from "@/lib/manual-catalogue";
import { getManualReportCheckout } from "@/lib/reports/checkout-catalogue";
import { automaticReportPublicPreview } from "@/lib/reports/public-preview";
import { answerAnchor } from "./answer-anchor";
import { normalizeSearchTerm } from "./public-search";

// Match complete informational subjects. Price, access, delivery and outcome
// qualifiers must not be silently dropped to return a generic report answer.
const personalReport = /^(?:(?:what is|what are|explain) (?:an? )?)?personali[sz]ed (?:astrology|birth chart|kundli|kundali|horoscope) reports?(?: (?:meaning|explained))?$/u;
const premiumReport = /^(?:(?:about|explain) )?premium (?:personali[sz]ed )?(?:kundli|kundali) (?:reports?(?: (?:contents|coverage))?|analysis)(?: explained)?$/u;
const premiumContents = /^what does (?:the )?premium (?:personali[sz]ed )?(?:kundli|kundali) report (?:include|cover)$/u;

export function reportGuideAnswers(query: string) {
  const term = normalizeSearchTerm(query);
  if (personalReport.test(term)) {
    const post = getBlogPost("personalized-astrology-report-delivery-guide");
    const section = post?.sections.find(part => part.heading === "How personalized astrology reports work");
    if (!post || !section?.paragraphs[0]) return [];
    const path = "/blog/" + post.slug;
    return [{
      path, href: path + "#" + answerAnchor(section.heading), locale: "en",
      heading: section.heading, answer: section.paragraphs[0], source: "lib/blog-content.ts",
    }];
  }
  if (premiumReport.test(term) || premiumContents.test(term)) {
    const report = getManualReport("premium-kundli");
    // Mirror the public detail page: automatic preview copy is shown only for
    // an existing report with a checkout-catalogue entry. No fee is copied here.
    const preview = report && getManualReportCheckout(report.slug)
      ? automaticReportPublicPreview(report.slug, "en") : null;
    if (!report || !preview) return [];
    const path = "/reports/" + report.slug;
    return [{
      path, href: path, locale: "en", heading: report.name.en,
      answer: preview.summary, source: "lib/reports/public-preview.ts",
    }];
  }
  return [];
}
