BEGIN;

CREATE TABLE "PublicSearchApplicationRun" (
    "id" TEXT PRIMARY KEY CHECK ("id" = 'authored-source'),
    "receipt" TEXT NOT NULL CHECK ("receipt" ~ '^[0-9a-f]{64}$'),
    "revision" TEXT NOT NULL CHECK ("revision" ~ '^[0-9a-f]{40}$'),
    "inventory" TEXT NOT NULL CHECK ("inventory" ~ '^[0-9a-f]{64}$'),
    "checkedAt" TIMESTAMPTZ(6) NOT NULL
);

ALTER TABLE "PublicSearchPlacement"
    ADD COLUMN "applicationReceipt" TEXT,
    ADD COLUMN "applicationPageHash" TEXT,
    ADD CONSTRAINT "PublicSearchPlacement_application_proof" CHECK (
        ("applicationReceipt" IS NULL AND "applicationPageHash" IS NULL)
        OR ("applicationReceipt" IS NOT NULL AND "applicationPageHash" IS NOT NULL
            AND "applicationReceipt" ~ '^[0-9a-f]{64}$' AND "applicationPageHash" ~ '^[0-9a-f]{64}$')
    );

COMMIT;
