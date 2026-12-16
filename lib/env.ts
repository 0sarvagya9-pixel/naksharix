import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url().optional(),
  DIRECT_URL: z.string().url().optional(),
  NEXTAUTH_SECRET: z.string().min(32).optional(),
  NEXTAUTH_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(32).optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().default("https://www.naksharix.com"),
  NEXT_PUBLIC_APP_NAME: z.string().default("Naksharix"),
  NEXT_PUBLIC_WHATSAPP_NUMBER: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash"),
  AI_ASTROLOGER_ENABLED: z.enum(["true", "false"]).default("false"),
  AI_REPORT_GENERATOR_ENABLED: z.enum(["true", "false"]).default("false"),
  AI_CREDIT_USAGE_ENABLED: z.enum(["true", "false"]).default("false"),
  AI_CREDIT_PACK_SALES_ENABLED: z.enum(["true", "false"]).default("false"),
  AI_CREDIT_APPROVED_MODEL: z.string().optional(),
  AI_CREDIT_PACK_VERSION: z.string().optional(),
  AI_CREDIT_PACK_PRICE_PAISE: z.string().optional(),
  AI_CREDIT_PACK_UNITS: z.string().optional(),
  AI_MEMBERSHIP_SALES_ENABLED: z.enum(["true","false"]).default("false"),
  AI_MEMBERSHIP_PLAN_ID: z.string().optional(),
  AI_MEMBERSHIP_VERSION: z.string().optional(),
  AI_MEMBERSHIP_PRICE_PAISE: z.string().optional(),
  AI_MEMBERSHIP_UNITS: z.string().optional(),
  AI_MEMBERSHIP_TOTAL_CYCLES: z.string().optional(),
  EXPERT_SERVICE_INTAKE_ENABLED: z.enum(["true","false"]).default("false"),
  EXPERT_SERVICE_SALES_ENABLED: z.enum(["true","false"]).default("false"),
  B2B_INTEGRATION_ENABLED: z.enum(["true","false"]).default("false"),
  B2B_CHART_PDF_ENABLED: z.enum(["true","false"]).default("false"),
  B2B_BILLING_DRAFTS_ENABLED: z.enum(["true","false"]).default("false"),
  B2B_WHITE_LABEL_ENABLED: z.enum(["true","false"]).default("false"),
  DIGITAL_PACKAGE_SALES_ENABLED: z.enum(["true","false"]).default("false"),
  DIGITAL_PACKAGE_APPROVED_OFFERS: z.string().optional(),
  DIGITAL_PACKAGE_GENERATION_ENABLED: z.enum(["true","false"]).default("false"),
  PREMIUM_REMINDERS_ENABLED: z.enum(["true","false"]).default("false"),
  WEB_PUSH_ENABLED: z.enum(["true","false"]).default("false"),
  WEB_PUSH_PUBLIC_KEY: z.string().optional(),
  WEB_PUSH_PRIVATE_KEY: z.string().optional(),
  WEB_PUSH_ENDPOINT_KEY: z.string().optional(),
  ALLOW_AI_DIAGNOSTICS: z.enum(["true", "false"]).default("false"),
  SUBSCRIPTIONS_ENABLED: z.enum(["true", "false"]).default("false"),
  PROVIDER_DOCUMENT_INTAKE_ENABLED: z.enum(["true", "false"]).default("false"),
  PUJA_BOOKINGS_ENABLED: z.enum(["true", "false"]).default("false"),
  PUJA_REQUEST_INTAKE_ENABLED: z.enum(["true", "false"]).default("false"),
  PUJA_PAYMENTS_ENABLED: z.enum(["true", "false"]).default("false"),
  SHOP_PAYMENTS_ENABLED: z.enum(["true", "false"]).default("false"),
  REDIS_URL: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_SITE_VERIFICATION: z.string().optional(),
  ADSENSE_SITE_APPROVED: z.enum(["true", "false"]).default("false"),
  ADSENSE_CMP_VERIFIED: z.enum(["true", "false"]).default("false"),
  ADSENSE_ENABLE_SERVING: z.enum(["true", "false"]).default("false"),
  ADSENSE_SLOT_KUNDLI_GUIDE: z.string().optional(),
  ADSENSE_SLOT_KUNDLI_LEARNING: z.string().optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  EMAIL_QA_RECIPIENT: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  NEXT_PUBLIC_RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_SECRET: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  ASTROLOGY_PROVIDER: z.enum(["mock", "swiss", "own_engine", "vedic_rishi", "prokerala", "divineapi"]).default("mock"),
  VEDIC_RISHI_USER_ID: z.string().optional(),
  VEDIC_RISHI_API_KEY: z.string().optional(),
  DIVINE_API_KEY: z.string().optional(),
  ASTROLOGY_API_KEY: z.string().optional(),
  PROKERALA_CLIENT_ID: z.string().optional(),
  PROKERALA_CLIENT_SECRET: z.string().optional(),
  VEDASTRO_API_URL: z.string().url().default("https://api.vedastro.org/api"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  EMAIL_PROVIDER: z.enum(["disabled", "smtp", "ses"]).default("disabled"),
  AWS_SES_REGION: z.string().optional(),
  AWS_SES_FROM: z.string().optional(),
  REPORT_STORAGE_DRIVER: z.enum(["database", "r2", "s3"]).default("database"),
  AUTO_REPORT_DELIVERY_ENABLED: z.enum(["true", "false"]).default("false"),
  CLOUDFLARE_R2_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_R2_ACCESS_KEY_ID: z.string().optional(),
  CLOUDFLARE_R2_SECRET_ACCESS_KEY: z.string().optional(),
  CLOUDFLARE_R2_BUCKET: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_S3_BUCKET: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_GA_ID: z.string().optional()
});

const parsed = envSchema.parse(process.env);

export const env = {
  ...parsed,
  JWT_SECRET: parsed.JWT_SECRET || parsed.NEXTAUTH_SECRET || "replace-this-development-secret-with-32-characters",
  NEXTAUTH_URL: parsed.NEXTAUTH_URL || parsed.NEXT_PUBLIC_APP_URL,
  RAZORPAY_KEY_SECRET: parsed.RAZORPAY_KEY_SECRET || parsed.RAZORPAY_SECRET,
  NEXT_PUBLIC_RAZORPAY_KEY_ID: parsed.NEXT_PUBLIC_RAZORPAY_KEY_ID || parsed.RAZORPAY_KEY_ID
};

export function validateProductionEnv() {
  const issues: string[] = [];
  const geminiConfigured = Boolean(env.GEMINI_API_KEY && !env.GEMINI_API_KEY.startsWith("your_"));
  if (!env.DATABASE_URL) issues.push("DATABASE_URL is required in production");
  if (env.JWT_SECRET.includes("replace-with") || env.JWT_SECRET.includes("development-secret")) issues.push("Production auth secret must not use a placeholder value");
  if (!env.NEXT_PUBLIC_APP_URL.startsWith("https://")) issues.push("NEXT_PUBLIC_APP_URL must use HTTPS in production");
  if (env.ASTROLOGY_PROVIDER === "mock") issues.push("ASTROLOGY_PROVIDER=mock is not allowed in production");
  if (env.AI_ASTROLOGER_ENABLED === "true" && !geminiConfigured) issues.push("A real Gemini key is required when AI_ASTROLOGER_ENABLED=true");
  if (env.AI_REPORT_GENERATOR_ENABLED === "true" && !geminiConfigured) issues.push("A real Gemini key is required when AI_REPORT_GENERATOR_ENABLED=true");
  if (env.ALLOW_AI_DIAGNOSTICS === "true") issues.push("ALLOW_AI_DIAGNOSTICS must remain false in production");
  if (env.ADSENSE_ENABLE_SERVING === "true") {
    if (env.ADSENSE_SITE_APPROVED !== "true") issues.push("AdSense serving requires site approval evidence");
    if (env.ADSENSE_CMP_VERIFIED !== "true") issues.push("AdSense serving requires certified CMP verification");
    if (!env.ADSENSE_SLOT_KUNDLI_GUIDE && !env.ADSENSE_SLOT_KUNDLI_LEARNING) issues.push("AdSense serving requires at least one verified ad slot");
  }
  if (issues.length) throw new Error(`Invalid production environment:\n${issues.join("\n")}`);
}
