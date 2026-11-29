import {z} from "zod";
import {AUTO_REPORT_SLUGS} from "@/lib/reports/automatic-report-input";

export const R31_SCOPE="premium-report-branding" as const;
export const R31_ATTRIBUTION="Powered by Naksharix" as const;
export const R31_CONSENT="naksharix-owned-report-branding-v1" as const;
export const R31_FIXTURE="naksharix-fictional-brand-preview-v1" as const;
export const R31_MAX_ASSET_INPUT=1_048_576;
export const R31_MAX_ASSET_BYTES=524_288;
export const R31_MAX_PIXELS=1_048_576;
export const R31_PREVIEW_DAYS=7;
export const R31_DNS_CHALLENGE_MS=24*60*60*1000;
export const R31_DNS_VERIFIED_MS=7*24*60*60*1000;
const id=z.string().min(1).max(100);
const reference=z.string().trim().min(5).max(160).regex(/^[^\u0000-\u001f\u007f<>]+$/);
export const brandNameSchema=z.string().trim().min(2).max(48).regex(/^[A-Za-z0-9\u0900-\u097f\u200c\u200d .,'&()-]+$/).refine(value=>/[A-Za-z0-9\u0904-\u0939\u0958-\u0961\u0966-\u096f]/.test(value),"Use a visible brand name.");
export const r31OwnerActionSchema=z.discriminatedUnion("action",[
 z.object({action:z.literal("brand-draft"),tenantId:id,displayName:brandNameSchema,licenceReference:reference,logo:z.object({mimeType:z.enum(["image/png","image/jpeg"]),base64:z.string().min(8).max(Math.ceil(R31_MAX_ASSET_INPUT/3)*4)}).strict()}).strict(),
 z.object({action:z.literal("domain-claim"),tenantId:id,hostname:z.string().min(4).max(253)}).strict(),
 z.object({action:z.literal("domain-challenge"),tenantId:id,claimId:id}).strict(),
 z.object({action:z.literal("domain-verify"),tenantId:id,claimId:id,challengeVersion:z.number().int().min(1)}).strict(),
 z.object({action:z.literal("domain-revoke"),tenantId:id,claimId:id,confirmed:z.literal(true)}).strict(),
 z.object({action:z.literal("brand-revoke"),tenantId:id,profileId:id,confirmed:z.literal(true)}).strict()
]);
export const r31AdminActionSchema=z.discriminatedUnion("action",[
 z.object({action:z.literal("grant"),tenantId:id,scope:z.literal(R31_SCOPE),contractReference:reference,expiresAt:z.string().datetime(),allowOwnedReportDerivatives:z.boolean(),ownerConfirmed:z.literal(true)}).strict(),
 z.object({action:z.literal("grant-revoke"),tenantId:id,grantId:id,confirmed:z.literal(true)}).strict(),
 z.object({action:z.literal("brand-approve"),tenantId:id,profileId:id,assetHash:z.string().regex(/^[a-f0-9]{64}$/),licenceReference:reference,licenceReviewed:z.literal(true),attributionConfirmed:z.literal(true)}).strict(),
 z.object({action:z.literal("brand-revoke"),tenantId:id,profileId:id,confirmed:z.literal(true)}).strict(),
 z.object({action:z.literal("preview-review"),tenantId:id,previewId:id,checksum:z.string().regex(/^[a-f0-9]{64}$/),contentAndBrandReviewed:z.literal(true)}).strict(),
 z.object({action:z.literal("preview-revoke"),tenantId:id,previewId:id,confirmed:z.literal(true)}).strict()
]);
const previewBase={tenantId:id,profileId:id,requestId:z.string().uuid()};
export const r31PreviewSchema=z.discriminatedUnion("kind",[
 z.object({...previewBase,kind:z.literal("SYNTHETIC"),reportSlug:z.enum(AUTO_REPORT_SLUGS),language:z.enum(["en","hi","hinglish"])}).strict(),
 z.object({...previewBase,kind:z.literal("OWNED_REPORT"),sourceReportId:id,subjectPermission:z.literal(true),brandingConsent:z.literal(R31_CONSENT)}).strict()
]);
export type R31PreviewInput=z.infer<typeof r31PreviewSchema>;
export type R31OwnerAction=z.infer<typeof r31OwnerActionSchema>;
export type R31AdminAction=z.infer<typeof r31AdminActionSchema>;
