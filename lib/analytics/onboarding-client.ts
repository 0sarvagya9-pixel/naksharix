export const onboardingConsentKey = "naksharix-onboarding-consent-v1";
const receiptKey = "naksharix-onboarding-receipt-v1";

export function onboardingConsented(): boolean {
  try {
    const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
    return privacy.doNotTrack !== "1" && !privacy.globalPrivacyControl &&
      localStorage.getItem(onboardingConsentKey) === "granted";
  } catch { return false; }
}

export function setOnboardingConsent(granted: boolean) {
  localStorage.setItem(onboardingConsentKey, granted ? "granted" : "denied");
  if (!granted) localStorage.removeItem(receiptKey);
}

export function rememberOnboardingReceipt(value?: unknown) {
  try {
    if (onboardingConsented() && typeof value === "string" && /^\d{4}-\d{2}-\d{2}\.[a-f0-9]{64}$/.test(value)) {
      localStorage.setItem(receiptKey, value);
    } else {
      localStorage.removeItem(receiptKey);
    }
  } catch { /* A blocked storage preference must never interrupt onboarding. */ }
}

export function pendingOnboardingReceipt(): string | undefined {
  try {
    const proof = localStorage.getItem(receiptKey);
    if (proof && onboardingConsented() && Date.now() - Date.parse(proof.slice(0, 10)) < 7 * 86400000) return proof;
    localStorage.removeItem(receiptKey);
  } catch { /* No optional measurement when storage is unavailable. */ }
}
