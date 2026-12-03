// Gateway, order and rate amounts use integer INR paise. Formatting never converts currency.
export function formatInrPaise(paise: number, locale: string): string {
  if (!Number.isSafeInteger(paise)) throw new RangeError("Invalid amount in paise");
  const tag = locale === "hi" ? "hi-IN" : ["en", "hinglish"].includes(locale) ? "en-IN" : locale;
  return new Intl.NumberFormat(tag, { style: "currency", currency: "INR" }).format(paise / 100);
}
