-- R31 additive migration. Reviewed deployment only; flags remain off.
-- No customer report, payment, API key, price or existing contract row is updated.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
-- CreateTable
CREATE TABLE IF NOT EXISTS "R31BrandAsset" (
    "tenantId" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "R31BrandAsset_pkey" PRIMARY KEY ("tenantId","sha256")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "R31BrandProfile" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "displayName" TEXT NOT NULL,
    "licenceReference" TEXT NOT NULL,
    "assetHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "revokedById" TEXT,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "R31BrandProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "R31ReportGrant" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "contractReference" TEXT NOT NULL,
    "allowOwnedReportDerivatives" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "approvedById" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "R31ReportGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "R31DomainClaim" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "hostname" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "challengeHash" TEXT,
    "challengeVersion" INTEGER NOT NULL DEFAULT 1,
    "challengeExpiresAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "verifiedUntil" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lastAttemptAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "R31DomainClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "R31ReportPreview" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "grantId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sourceReportId" TEXT,
    "sourceChecksum" TEXT,
    "sourceSnapshotHash" TEXT,
    "consentVersion" TEXT,
    "subjectPermissionAt" TIMESTAMP(3),
    "reportSlug" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "fixtureVersion" TEXT,
    "asOf" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'GENERATING',
    "bytes" BYTEA,
    "checksum" TEXT,
    "size" INTEGER,
    "pageCount" INTEGER,
    "errorCode" TEXT,
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "R31ReportPreview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "R31BrandProfile_tenantId_status_idx" ON "R31BrandProfile"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "R31BrandProfile_tenantId_version_key" ON "R31BrandProfile"("tenantId", "version");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "R31BrandProfile_id_tenantId_key" ON "R31BrandProfile"("id", "tenantId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "R31ReportGrant_tenantId_status_idx" ON "R31ReportGrant"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "R31ReportGrant_id_tenantId_key" ON "R31ReportGrant"("id", "tenantId");

-- CreateIndex
-- A pending claim is not ownership. Only proven VERIFIED ownership is global.
DROP INDEX IF EXISTS "R31DomainClaim_hostname_key";
CREATE UNIQUE INDEX IF NOT EXISTS "R31DomainClaim_tenantId_hostname_key" ON "R31DomainClaim"("tenantId", "hostname");
CREATE INDEX IF NOT EXISTS "R31DomainClaim_hostname_status_idx" ON "R31DomainClaim"("hostname", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "R31DomainClaim_verified_hostname_key" ON "R31DomainClaim"("hostname") WHERE "status"='VERIFIED';

-- CreateIndex
CREATE INDEX IF NOT EXISTS "R31DomainClaim_tenantId_status_idx" ON "R31DomainClaim"("tenantId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "R31ReportPreview_tenantId_status_createdAt_idx" ON "R31ReportPreview"("tenantId", "status", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "R31ReportPreview_sourceReportId_idx" ON "R31ReportPreview"("sourceReportId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "R31ReportPreview_tenantId_requestId_key" ON "R31ReportPreview"("tenantId", "requestId");

-- AddForeignKey
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31BrandAsset_tenantId_fkey' AND conrelid='"R31BrandAsset"'::regclass) THEN
  ALTER TABLE "R31BrandAsset" ADD CONSTRAINT "R31BrandAsset_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "BusinessTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
 END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31BrandProfile_tenantId_fkey' AND conrelid='"R31BrandProfile"'::regclass) THEN
  ALTER TABLE "R31BrandProfile" ADD CONSTRAINT "R31BrandProfile_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "BusinessTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
 END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31BrandProfile_tenantId_assetHash_fkey' AND conrelid='"R31BrandProfile"'::regclass) THEN
  ALTER TABLE "R31BrandProfile" ADD CONSTRAINT "R31BrandProfile_tenantId_assetHash_fkey" FOREIGN KEY ("tenantId", "assetHash") REFERENCES "R31BrandAsset"("tenantId", "sha256") ON DELETE NO ACTION ON UPDATE CASCADE;
 END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31ReportGrant_tenantId_fkey' AND conrelid='"R31ReportGrant"'::regclass) THEN
  ALTER TABLE "R31ReportGrant" ADD CONSTRAINT "R31ReportGrant_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "BusinessTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
 END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31DomainClaim_tenantId_fkey' AND conrelid='"R31DomainClaim"'::regclass) THEN
  ALTER TABLE "R31DomainClaim" ADD CONSTRAINT "R31DomainClaim_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "BusinessTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
 END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31ReportPreview_tenantId_fkey' AND conrelid='"R31ReportPreview"'::regclass) THEN
  ALTER TABLE "R31ReportPreview" ADD CONSTRAINT "R31ReportPreview_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "BusinessTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
 END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31ReportPreview_profileId_tenantId_fkey' AND conrelid='"R31ReportPreview"'::regclass) THEN
  ALTER TABLE "R31ReportPreview" ADD CONSTRAINT "R31ReportPreview_profileId_tenantId_fkey" FOREIGN KEY ("profileId", "tenantId") REFERENCES "R31BrandProfile"("id", "tenantId") ON DELETE NO ACTION ON UPDATE CASCADE;
 END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31ReportPreview_grantId_tenantId_fkey' AND conrelid='"R31ReportPreview"'::regclass) THEN
  ALTER TABLE "R31ReportPreview" ADD CONSTRAINT "R31ReportPreview_grantId_tenantId_fkey" FOREIGN KEY ("grantId", "tenantId") REFERENCES "R31ReportGrant"("id", "tenantId") ON DELETE NO ACTION ON UPDATE CASCADE;
 END IF;
END $$;

-- Composite ownership references protect isolation, while deferred checks allow
-- the existing User -> BusinessTenant cascade to delete all dependent rows.
ALTER TABLE "R31BrandProfile" ALTER CONSTRAINT "R31BrandProfile_tenantId_assetHash_fkey" DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "R31ReportPreview" ALTER CONSTRAINT "R31ReportPreview_profileId_tenantId_fkey" DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "R31ReportPreview" ALTER CONSTRAINT "R31ReportPreview_grantId_tenantId_fkey" DEFERRABLE INITIALLY DEFERRED;

DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31BrandAsset_bounds' AND conrelid='"R31BrandAsset"'::regclass) THEN
  ALTER TABLE "R31BrandAsset" ADD CONSTRAINT "R31BrandAsset_bounds" CHECK (
   "sha256" ~ '^[a-f0-9]{64}$' AND "mimeType"='image/png' AND "width" BETWEEN 8 AND 512 AND "height" BETWEEN 8 AND 512 AND
   "size" BETWEEN 1 AND 524288 AND octet_length("bytes")="size");
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31BrandProfile_contract' AND conrelid='"R31BrandProfile"'::regclass) THEN
  ALTER TABLE "R31BrandProfile" ADD CONSTRAINT "R31BrandProfile_contract" CHECK (
   "version">0 AND char_length("displayName") BETWEEN 2 AND 48 AND char_length("licenceReference") BETWEEN 5 AND 160 AND
   "assetHash" ~ '^[a-f0-9]{64}$' AND "status" IN ('DRAFT','APPROVED','REVOKED') AND
   ("status"<>'APPROVED' OR ("approvedAt" IS NOT NULL AND "approvedById" IS NOT NULL)) AND
   ("status"<>'DRAFT' OR ("approvedAt" IS NULL AND "approvedById" IS NULL)) AND
   ("status"<>'REVOKED' OR ("revokedAt" IS NOT NULL AND "revokedById" IS NOT NULL)));
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31ReportGrant_contract' AND conrelid='"R31ReportGrant"'::regclass) THEN
  ALTER TABLE "R31ReportGrant" ADD CONSTRAINT "R31ReportGrant_contract" CHECK (
   "scope"='premium-report-branding' AND char_length("contractReference") BETWEEN 5 AND 160 AND "expiresAt">"createdAt" AND
   "status" IN ('ACTIVE','REVOKED') AND ("status"<>'REVOKED' OR "revokedAt" IS NOT NULL));
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31DomainClaim_contract' AND conrelid='"R31DomainClaim"'::regclass) THEN
  ALTER TABLE "R31DomainClaim" ADD CONSTRAINT "R31DomainClaim_contract" CHECK (
   "hostname"=lower("hostname") AND char_length("hostname") BETWEEN 4 AND 253 AND "hostname" ~ '^[a-z0-9][a-z0-9.-]+[a-z0-9]$' AND "challengeVersion">0 AND (
   ("status"='PENDING' AND "challengeHash" ~ '^[a-f0-9]{64}$' AND "challengeHash" IS NOT NULL AND "challengeExpiresAt" IS NOT NULL AND "verifiedUntil" IS NULL AND "revokedAt" IS NULL) OR
   ("status"='VERIFIED' AND "challengeHash" IS NULL AND "challengeExpiresAt" IS NULL AND "verifiedAt" IS NOT NULL AND "verifiedUntil">"verifiedAt" AND "verifiedUntil" IS NOT NULL AND "revokedAt" IS NULL) OR
   ("status"='REVOKED' AND "challengeHash" IS NULL AND "challengeExpiresAt" IS NULL AND "verifiedUntil" IS NULL AND "revokedAt" IS NOT NULL)));
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='R31ReportPreview_contract' AND conrelid='"R31ReportPreview"'::regclass) THEN
  ALTER TABLE "R31ReportPreview" ADD CONSTRAINT "R31ReportPreview_contract" CHECK (
   "language" IN ('en','hi','hinglish') AND "expiresAt">"createdAt" AND
   "status" IN ('GENERATING','PENDING_REVIEW','REVIEWED','FAILED','REVOKED','EXPIRED') AND (
    ("kind"='SYNTHETIC' AND "fixtureVersion"='naksharix-fictional-brand-preview-v1' AND "sourceReportId" IS NULL AND "sourceChecksum" IS NULL AND "sourceSnapshotHash" IS NULL AND "consentVersion" IS NULL AND "subjectPermissionAt" IS NULL) OR
    ("kind"='OWNED_REPORT' AND "fixtureVersion" IS NULL AND "sourceReportId" IS NOT NULL AND "sourceChecksum" ~ '^[a-f0-9]{64}$' AND "sourceChecksum" IS NOT NULL AND "sourceSnapshotHash" ~ '^[a-f0-9]{64}$' AND "sourceSnapshotHash" IS NOT NULL AND "consentVersion"='naksharix-owned-report-branding-v1' AND "consentVersion" IS NOT NULL AND "subjectPermissionAt" IS NOT NULL)
   ) AND ("bytes" IS NULL OR ("size"=octet_length("bytes") AND "size" BETWEEN 1 AND 5242880 AND "size" IS NOT NULL AND "checksum" ~ '^[a-f0-9]{64}$' AND "checksum" IS NOT NULL AND "pageCount" BETWEEN 4 AND 30 AND "pageCount" IS NOT NULL)) AND
   ("status" NOT IN ('PENDING_REVIEW','REVIEWED') OR "bytes" IS NOT NULL) AND
   ("status" NOT IN ('GENERATING','FAILED','REVOKED','EXPIRED') OR "bytes" IS NULL) AND
   ("status"<>'REVIEWED' OR ("approvedAt" IS NOT NULL AND "approvedById" IS NOT NULL)));
 END IF;
END $$;

-- Assets and approval-bound fields are append-only. Revocation and expiry erase
-- derivative bytes but retain the source/brand/grant/checksum review provenance.
CREATE OR REPLACE FUNCTION public.r31_immutable_asset() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'R31_ASSET_IMMUTABLE'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.r31_bound_profile() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF ROW(NEW."id",NEW."tenantId",NEW."version",NEW."displayName",NEW."licenceReference",NEW."assetHash",NEW."createdById",NEW."createdAt") IS DISTINCT FROM
    ROW(OLD."id",OLD."tenantId",OLD."version",OLD."displayName",OLD."licenceReference",OLD."assetHash",OLD."createdById",OLD."createdAt") THEN RAISE EXCEPTION 'R31_PROFILE_IMMUTABLE'; END IF;
 IF (OLD."status"='REVOKED' AND NEW."status"<>'REVOKED') OR (OLD."status"='APPROVED' AND NEW."status" NOT IN ('APPROVED','REVOKED')) OR
    (OLD."approvedAt" IS NOT NULL AND ROW(NEW."approvedAt",NEW."approvedById") IS DISTINCT FROM ROW(OLD."approvedAt",OLD."approvedById")) THEN RAISE EXCEPTION 'R31_PROFILE_APPROVAL_IMMUTABLE'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.r31_bound_grant() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF ROW(NEW."id",NEW."tenantId",NEW."scope",NEW."contractReference",NEW."allowOwnedReportDerivatives",NEW."expiresAt",NEW."approvedById",NEW."createdAt") IS DISTINCT FROM
    ROW(OLD."id",OLD."tenantId",OLD."scope",OLD."contractReference",OLD."allowOwnedReportDerivatives",OLD."expiresAt",OLD."approvedById",OLD."createdAt") OR
    (OLD."status"='REVOKED' AND NEW."status"<>'REVOKED') THEN RAISE EXCEPTION 'R31_GRANT_IMMUTABLE'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.r31_bound_domain() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF ROW(NEW."id",NEW."tenantId",NEW."hostname",NEW."createdAt") IS DISTINCT FROM ROW(OLD."id",OLD."tenantId",OLD."hostname",OLD."createdAt") THEN RAISE EXCEPTION 'R31_DOMAIN_OWNER_IMMUTABLE'; END IF;
 IF NEW."challengeVersion"=OLD."challengeVersion" THEN
  IF NEW."status"='PENDING' AND (OLD."status"<>'PENDING' OR ROW(NEW."challengeHash",NEW."challengeExpiresAt") IS DISTINCT FROM ROW(OLD."challengeHash",OLD."challengeExpiresAt")) THEN RAISE EXCEPTION 'R31_DOMAIN_REQUIRES_FRESH_CHALLENGE'; END IF;
 ELSE
  IF NEW."challengeVersion"<>OLD."challengeVersion"+1 OR NEW."status"<>'PENDING' OR NEW."challengeHash" IS NOT DISTINCT FROM OLD."challengeHash" THEN RAISE EXCEPTION 'R31_DOMAIN_CHALLENGE_VERSION'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.r31_bound_preview() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF ROW(NEW."id",NEW."tenantId",NEW."profileId",NEW."grantId",NEW."requestId",NEW."kind",NEW."sourceReportId",NEW."sourceChecksum",NEW."sourceSnapshotHash",NEW."consentVersion",NEW."subjectPermissionAt",NEW."reportSlug",NEW."language",NEW."fixtureVersion",NEW."asOf",NEW."createdById",NEW."createdAt",NEW."expiresAt") IS DISTINCT FROM
    ROW(OLD."id",OLD."tenantId",OLD."profileId",OLD."grantId",OLD."requestId",OLD."kind",OLD."sourceReportId",OLD."sourceChecksum",OLD."sourceSnapshotHash",OLD."consentVersion",OLD."subjectPermissionAt",OLD."reportSlug",OLD."language",OLD."fixtureVersion",OLD."asOf",OLD."createdById",OLD."createdAt",OLD."expiresAt") THEN RAISE EXCEPTION 'R31_PREVIEW_BINDING_IMMUTABLE'; END IF;
 IF OLD."checksum" IS NOT NULL AND (ROW(NEW."checksum",NEW."size",NEW."pageCount") IS DISTINCT FROM ROW(OLD."checksum",OLD."size",OLD."pageCount") OR (NEW."bytes" IS NOT NULL AND NEW."bytes" IS DISTINCT FROM OLD."bytes")) THEN RAISE EXCEPTION 'R31_PREVIEW_CONTENT_IMMUTABLE'; END IF;
 IF OLD."approvedAt" IS NOT NULL AND ROW(NEW."approvedAt",NEW."approvedById") IS DISTINCT FROM ROW(OLD."approvedAt",OLD."approvedById") THEN RAISE EXCEPTION 'R31_PREVIEW_REVIEW_IMMUTABLE'; END IF;
 IF (OLD."status" IN ('FAILED','REVOKED','EXPIRED') AND NEW."status" NOT IN (OLD."status",'REVOKED','EXPIRED')) OR
    (OLD."status"='REVIEWED' AND NEW."status" NOT IN ('REVIEWED','REVOKED','EXPIRED')) OR
    (OLD."status"='PENDING_REVIEW' AND NEW."status" NOT IN ('PENDING_REVIEW','REVIEWED','REVOKED','EXPIRED')) THEN RAISE EXCEPTION 'R31_PREVIEW_TRANSITION'; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS "R31BrandAsset_immutable" ON "R31BrandAsset";
CREATE TRIGGER "R31BrandAsset_immutable" BEFORE UPDATE ON "R31BrandAsset" FOR EACH ROW EXECUTE FUNCTION public.r31_immutable_asset();
DROP TRIGGER IF EXISTS "R31BrandProfile_bound" ON "R31BrandProfile";
CREATE TRIGGER "R31BrandProfile_bound" BEFORE UPDATE ON "R31BrandProfile" FOR EACH ROW EXECUTE FUNCTION public.r31_bound_profile();
DROP TRIGGER IF EXISTS "R31ReportGrant_bound" ON "R31ReportGrant";
CREATE TRIGGER "R31ReportGrant_bound" BEFORE UPDATE ON "R31ReportGrant" FOR EACH ROW EXECUTE FUNCTION public.r31_bound_grant();
DROP TRIGGER IF EXISTS "R31DomainClaim_bound" ON "R31DomainClaim";
CREATE TRIGGER "R31DomainClaim_bound" BEFORE UPDATE ON "R31DomainClaim" FOR EACH ROW EXECUTE FUNCTION public.r31_bound_domain();
DROP TRIGGER IF EXISTS "R31ReportPreview_bound" ON "R31ReportPreview";
CREATE TRIGGER "R31ReportPreview_bound" BEFORE UPDATE ON "R31ReportPreview" FOR EACH ROW EXECUTE FUNCTION public.r31_bound_preview();
COMMIT;

