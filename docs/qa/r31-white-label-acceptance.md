# R31 — private Royal branding and domain ownership registry

Original requirement remains PARTIAL until actual attribution/licence approval and contracted acceptance exist. This implementation is additive and defaults off: both `B2B_INTEGRATION_ENABLED` and `B2B_WHITE_LABEL_ENABLED` must be true. Existing B2B API scopes, keys, rates and billing units are unchanged.

## Technical acceptance

- Tenant-owned immutable raster assets: bounded PNG/JPEG input, decoded and normalized to PNG, metadata removed, size/pixel caps, immutable SHA-256 storage and no remote image URL.
- Versioned brand drafts; owner-level administrative licence/attribution approval and revocation. Name/logo changes create a new version; no mutation of approved branding.
- Explicit expiring `premium-report-branding` tenant grant. It is separate from paid API-key scopes. Permission for owned-report derivatives is opt-in per grant.
- Real Royal renderer receives an opaque server-approved brand context. Existing content/input binding, all 15 reports, three languages, pagination and disclaimers remain intact. Powered by Naksharix attribution remains visible. Public/unbranded generation follows its existing path unchanged.
- Private synthetic previews use server-owned fictional inputs. A real derivative requires ownership of an already generated Royal report, exact non-refunded paid entitlement, existing permission checks, intact source PDF/QC binding and explicit branding consent. It does not mutate the original report or trigger delivery. Correction histories require a separately implemented reviewed-revision source binding and are rejected by this first derivative contract.
- Tenant-private generated files require checksum-bound admin review before owner download; tenant/grant/brand/source revocation and changed source snapshots deny access. Synthetic previews and paid-source derivatives are labelled distinctly.
- Pending domain claims are unique per tenant and canonical hostname; they cannot reserve another tenant's domain without DNS proof. A partial unique index and consistent tenant-then-host transaction locks permit one verified owner. Proof publication rechecks the exact challenge version, hash, status and expiry after resolution. A stale verified claim is retired only after a new valid proof, retaining the previous tenant identity and history. Random expiring TXT challenges, fresh rotation, one-time consumption, bounded resolution, revocation and verified lookup remain enforced. A verified record establishes ownership. To serve an attached hostname, the operator separately pins its approved public brand version in `B2B_WHITE_LABEL_PUBLIC_HOSTS` using comma-separated `hostname=profileId` pairs. The root serves the profile name, logo and attribution while the tenant contract, scope, brand and DNS proof are current. Other application paths on that hostname return 404. Hosting attachment and TLS are Stage 3 operations.

## Evidence to produce

Use a dedicated disposable PostgreSQL instance and synthetic users/contracts/assets/paid ledgers; no real customer records or provider writes. Exercise cross-tenant denial, approval/revocation during rendering, malformed/oversized/vector/animated assets, immutable hashes, renderer receipt integrity, all 15 report-language combinations, DNS token expiry/rotation/replay/concurrent ownership, existing source entitlement/refund and source-change denial. Preserve focused lint/typecheck, database upgrade evidence and PDF samples. Tests are not native-language, legal/licence or merchant acceptance.

## Implementation sources

- https://sharp.pixelplumbing.com/api-constructor/ — bounded pixel decoding and failOn policy.
- https://sharp.pixelplumbing.com/api-input/ — metadata inspection is not full decoding; normalization must complete before storage.
- https://nodejs.org/download/release/v22.17.0/docs/api/dns.html — isolated Resolver timeout/tries, TXT resolution and cancellation.

The 29-Nov continuation integrates this slice with R30 billing and the existing audit repairs. Its PostgreSQL 17.12 rehearsal covers both the 63-table production structure upgraded to 69 tables and a fresh 69-table Prisma structure, applying both additive migrations twice. The combined runtime is separately retested; earlier PostgreSQL 16 receipts remain historical evidence. Deployment records must identify the final committed revision independently. Admission remains off until the actual contractual and licence conditions are satisfied; source integration does not create a tenant approval or activate commercial hosting.
