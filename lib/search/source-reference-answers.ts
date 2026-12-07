/** Hinglish readers can use an exact English reference name without changing
 * their interface language. Keep any explicit Hinglish answer first, and use
 * only the published English lookup for the fallback. */
export function sourceReferenceAnswers<T>(
  read: (query: string, requestedLocale: string, preview: boolean) => T[],
  query: string,
  requestedLocale: string,
  preview: boolean,
): T[] {
  const answers = read(query, requestedLocale, preview);
  return answers.length || requestedLocale !== "hinglish" ? answers : read(query, "en", false);
}
