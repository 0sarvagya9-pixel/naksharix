/** This ID is shared by the rendered heading, site search and structured data. */
export function answerAnchor(heading: string) {
  const words = heading.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  return "answer-" + words.replaceAll(" ", "-");
}
