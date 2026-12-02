import { gunaMilanHindiGuide } from "./guna-milan";
import { tarotHindiGuide } from "./tarot";

export const hindiBlogGuides = [gunaMilanHindiGuide, tarotHindiGuide] as const;

export function findHindiBlogGuide(slug: string) {
  return hindiBlogGuides.find((article) => article.slug === slug);
}
