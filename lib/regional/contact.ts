// Destination and telephone country are independent. Store contact numbers in E.164.
import { getCountries, getCountryCallingCode, isSupportedCountry, parsePhoneNumberFromString } from "libphonenumber-js/min";

export const contactCountries = getCountries().map(country => ({
  country,
  callingCode: getCountryCallingCode(country)
}));

export function checkoutPhone(raw: string, defaultCountry: string): string | null {
  const text = raw.trim();
  if (!/^[+]?[0-9() -]{3,30}$/.test(text)) return null;
  // Older clients can send an international number without a separate country field.
  const international = text.startsWith("+");
  const country = isSupportedCountry(defaultCountry) ? defaultCountry : undefined;
  if (!international && !country) return null;
  if (!international && country === "IN" && text.replace(/[() -]/g, "").length !== 10) return null;
  const parsed = parsePhoneNumberFromString(text, { defaultCountry: country, extract: false });
  if (!parsed?.isPossible() || !/^\+[1-9]\d{2,14}$/.test(parsed.number)) return null;
  if (parsed.countryCallingCode === "91" && parsed.nationalNumber.length !== 10) return null;
  return parsed.number;
}
