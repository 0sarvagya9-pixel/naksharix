-- Additive migration: preserve all existing account, report and payment preferences.
ALTER TABLE "User" ADD COLUMN "preferredUiLocale" TEXT;
ALTER TABLE "User" ADD CONSTRAINT "User_preferredUiLocale_check" CHECK ("preferredUiLocale" IS NULL OR "preferredUiLocale" IN ('en','hi','hinglish'));
