export const regionalBusinessLocales = ["bn", "mr", "fr", "es"] as const;
export type RegionalBusinessLocale = typeof regionalBusinessLocales[number];

export const businessEditionLabels: Record<RegionalBusinessLocale, string> = {
  bn: "বাংলা", mr: "मराठी", fr: "Français", es: "Español"
};

export function isRegionalBusinessLocale(code: string): code is RegionalBusinessLocale {
  return Object.hasOwn(businessEditionLabels, code);
}
