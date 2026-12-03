/** Draft translations are opt-in on preview/local environments only. Never
 * change the full production locale allowlist or the PDF/report language. */
export function languagePreviewEnabled() {
  return process.env.VERCEL_ENV !== "production" &&
    (process.env.VERCEL_ENV === "preview" || process.env.GLOBAL_LANGUAGE_PREVIEW === "true" || process.env.NODE_ENV === "development");
}
