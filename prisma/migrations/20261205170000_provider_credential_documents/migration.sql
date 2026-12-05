CREATE TABLE "ProviderCredentialDocument" (
  "id" TEXT NOT NULL,
  "astrologerProfileId" TEXT,
  "pujaPartnerId" TEXT,
  "bytes" BYTEA NOT NULL,
  "sha256" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "consentVersion" TEXT NOT NULL,
  "submittedById" TEXT NOT NULL,
  "consentedAt" TIMESTAMP(3) NOT NULL,
  "scanEngine" TEXT NOT NULL,
  "scannedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProviderCredentialDocument_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProviderCredentialDocument_exact_target" CHECK (num_nonnulls("astrologerProfileId", "pujaPartnerId") = 1),
  CONSTRAINT "ProviderCredentialDocument_size" CHECK ("sizeBytes" BETWEEN 1 AND 1048576 AND octet_length("bytes") = "sizeBytes"),
  CONSTRAINT "ProviderCredentialDocument_digest" CHECK ("sha256" ~ '^[a-f0-9]{64}$')
);
CREATE UNIQUE INDEX "ProviderCredentialDocument_astrologerProfileId_key" ON "ProviderCredentialDocument"("astrologerProfileId");
CREATE UNIQUE INDEX "ProviderCredentialDocument_pujaPartnerId_key" ON "ProviderCredentialDocument"("pujaPartnerId");
ALTER TABLE "ProviderCredentialDocument" ADD CONSTRAINT "ProviderCredentialDocument_astrologerProfileId_fkey" FOREIGN KEY ("astrologerProfileId") REFERENCES "AstrologerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProviderCredentialDocument" ADD CONSTRAINT "ProviderCredentialDocument_pujaPartnerId_fkey" FOREIGN KEY ("pujaPartnerId") REFERENCES "PujaPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
