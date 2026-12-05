import { lunarNodeReferences, type LunarNodeKey } from "../astrology/lunar-nodes-reference";
import { lunarNodeSourceTitles } from "./lunar-node-source-titles";
import { normalizeSearchTerm } from "./public-search";

export function lunarNodeSourceAnswers(query: string, requestedLocale: string, preview: boolean) {
  if (!preview && requestedLocale !== "en" && requestedLocale !== "hi") return [];
  if (!Object.hasOwn(lunarNodeSourceTitles, requestedLocale)) return [];
  const normalized = normalizeSearchTerm(query);
  const matches = lunarNodeSourceTitles[requestedLocale].filter(([label]) => normalizeSearchTerm(label) === normalized);
  if (!matches.length || new Set(matches.map(([, node]) => node)).size !== 1) return [];
  const [sourceTitle, node] = matches[0];
  if (!Object.hasOwn(lunarNodeReferences, node)) return [];
  const reference = lunarNodeReferences[node as LunarNodeKey];
  return [{ path: "/transits", href: `/transits#${reference.id}`, locale: "en",
    heading: reference.heading, answer: reference.answer, sourceTitle, sourceLocale: requestedLocale }];
}
