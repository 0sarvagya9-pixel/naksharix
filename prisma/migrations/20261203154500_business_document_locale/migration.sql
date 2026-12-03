ALTER TABLE "DigitalPackageOrder" ADD COLUMN IF NOT EXISTS "documentLocale" TEXT;

-- Read only the edition retained on unpurged business-name inputs. Earlier
-- files with purged inputs keep an unknown edition until their PDF is opened.
UPDATE "DigitalPackageOrder" AS o
SET "documentLocale" = COALESCE(i."privateInput"->>'documentLocale', i."privateInput"->>'language', 'en')
FROM "DigitalPackageItem" AS i
WHERE o.id = i."orderId" AND o."productKey" = 'business-name-numerology'
  AND i.kind = 'business-name' AND o."documentLocale" IS NULL
  AND jsonb_typeof(i."privateInput") = 'object'
  AND COALESCE(i."privateInput"->>'documentLocale', i."privateInput"->>'language', 'en')
      IN ('en', 'hi', 'hinglish', 'bn', 'mr', 'fr', 'es');
