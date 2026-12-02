import type { Locale } from "@/lib/i18n";

const devanagariHindi = new Set(["क्या", "कैसे", "मुझे", "मेरा", "मेरी", "कृपया", "बताइए", "समझाइए", "क्यों", "चाहिए"]);
const romanHindi = new Set(["meri", "mera", "mujhe", "aapko", "kaise", "kya", "chahiye", "batao", "batayein", "samjhao", "karo", "karein", "karna", "nahi", "nahin", "hain"]);
const english = new Set(["what", "how", "could", "please", "should", "explain", "about", "tell", "would", "which", "where", "when"]);

/** Use recognizable words rather than treating every Devanagari script as Hindi. */
export function detectChatLanguage(messages: readonly { role: string; content: string }[]): Locale | undefined {
  const latest = [...messages].reverse().find((message) => message.role === "user");
  if (!latest) return undefined;
  // Widget attachments are context. The typed question determines its language.
  const question = latest.content.split("\n\nText attachment:\n", 1)[0];
  const words = new Set(question.toLowerCase().match(/\p{Letter}[\p{Letter}\p{Mark}]*/gu) ?? []);
  if ([...words].some((word) => devanagariHindi.has(word))) return "hi";
  if ([...words].filter((word) => romanHindi.has(word)).length >= 2) return "hinglish";
  if (/^[\p{Script=Latin}\p{Mark}\p{Number}\p{Punctuation}\p{Symbol}\s]+$/u.test(question) &&
      [...words].filter((word) => english.has(word)).length >= 2) return "en";
  return undefined;
}
