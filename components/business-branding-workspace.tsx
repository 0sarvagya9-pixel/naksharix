"use client";
/* eslint-disable @next/next/no-img-element -- Authenticated private logo responses must not enter the public image optimizer. */
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/components/language-provider";
import { secureFetch } from "@/lib/security/csrf";
import { AUTO_REPORT_SLUGS } from "@/lib/reports/automatic-report-input";
import { R31_CONSENT, R31_FIXTURE, R31_MAX_ASSET_INPUT, R31_SCOPE, r31AdminActionSchema, r31OwnerActionSchema, r31PreviewSchema, type R31AdminAction, type R31OwnerAction, type R31PreviewInput } from "@/lib/business-integrations/white-label/contract";
import { r31Date, r31ErrorNotice, r31ReportLabels, r31StatusLabel, r31WorkspaceCopy, type R31Notice } from "@/lib/business-integrations/white-label/workspace-copy";

const id = z.string().min(1).max(100), date = z.string().datetime(), hash = z.string().length(64).regex(/^[a-f0-9]+$/);
const brandSchema = z.object({ id, tenantId: id, version: z.number().int().positive(), displayName: z.string().min(2).max(48), licenceReference: z.string().min(5).max(160), assetHash: hash, status: z.enum(["DRAFT", "APPROVED", "REVOKED"]), approvedAt: date.nullable(), revokedAt: date.nullable(), createdAt: date });
const grantSchema = z.object({ id, tenantId: id, scope: z.literal(R31_SCOPE), contractReference: z.string().min(5).max(160), allowOwnedReportDerivatives: z.boolean(), expiresAt: date, status: z.enum(["ACTIVE", "REVOKED"]), createdAt: date });
const domainSchema = z.object({ id, tenantId: id, hostname: z.string().min(4).max(253), status: z.enum(["PENDING", "VERIFIED", "REVOKED"]), challengeVersion: z.number().int().positive(), challengeExpiresAt: date.nullable(), verifiedAt: date.nullable(), verifiedUntil: date.nullable(), revokedAt: date.nullable(), createdAt: date });
const previewSchema = z.object({ id, tenantId: id, profileId: id, grantId: id, requestId: z.string().uuid(), kind: z.enum(["SYNTHETIC", "OWNED_REPORT"]), sourceReportId: id.nullable(), sourceChecksum: hash.nullable(), reportSlug: z.enum(AUTO_REPORT_SLUGS), language: z.enum(["en", "hi", "hinglish"]), fixtureVersion: z.string().nullable(), asOf: date, status: z.enum(["GENERATING", "PENDING_REVIEW", "REVIEWED", "FAILED", "EXPIRED", "REVOKED"]), checksum: hash.nullable(), size: z.number().int().positive().max(5_242_880).nullable(), pageCount: z.number().int().min(4).max(30).nullable(), errorCode: z.string().nullable(), approvedAt: date.nullable(), expiresAt: date, createdAt: date }).refine(row => !["PENDING_REVIEW", "REVIEWED"].includes(row.status) || Boolean(row.checksum && row.size && row.pageCount), "Missing prepared file receipt");
const tenantSchema = z.object({ id, displayName: z.string(), status: z.string(), contractExpiresAt: date, brands: z.array(brandSchema).max(50), grants: z.array(grantSchema).max(50), domains: z.array(domainSchema).max(5), previews: z.array(previewSchema).max(60) }).refine(row => [...row.brands, ...row.grants, ...row.domains, ...row.previews].every(record => record.tenantId === row.id), "Foreign tenant record");
const registrySchema = z.object({ enabled: z.boolean(), tenants: z.array(tenantSchema).max(100) });
type Brand = z.infer<typeof brandSchema>;
type Preview = z.infer<typeof previewSchema>;
type Tenant = z.infer<typeof tenantSchema>;
type Registry = z.infer<typeof registrySchema>;
type Action = R31OwnerAction | R31AdminAction;
type Receipt = Record<string, unknown>;
type Challenge = { tenantId: string; claimId: string; version: number; recordName: string; value: string; expiresAt: string };
type PdfReview = { id: string; checksum: string; url: string };
const box = "space-y-4 rounded-xl border border-[#dfc5ac] bg-white p-5";
const selectStyle = "mt-1 block w-full rounded-lg border bg-white p-2 text-inherit";
const isObject = (value: unknown): value is Receipt => Boolean(value && typeof value === "object" && !Array.isArray(value));
const merge = <T extends { id: string }>(rows: T[], item: T, limit: number) => [item, ...rows.filter(row => row.id !== item.id)].slice(0, limit);

function actionReceipt(input: Action, data: Receipt) {
  if (data.action !== input.action || data.tenantId !== input.tenantId) return false;
  if (input.action === "brand-draft" || input.action === "brand-approve") {
    const result = brandSchema.safeParse(data.brand);
    if (!result.success || result.data.tenantId !== input.tenantId) return false;
    const row = result.data;
    return input.action === "brand-draft" ? row.status === "DRAFT" && row.displayName === input.displayName && row.licenceReference === input.licenceReference : row.status === "APPROVED" && row.id === input.profileId && row.assetHash === input.assetHash && row.licenceReference === input.licenceReference && Boolean(row.approvedAt);
  }
  if (input.action === "grant") {
    const result = grantSchema.safeParse(data.grant);
    return result.success && result.data.tenantId === input.tenantId && result.data.status === "ACTIVE" && result.data.expiresAt === input.expiresAt && result.data.contractReference === input.contractReference && result.data.allowOwnedReportDerivatives === input.allowOwnedReportDerivatives;
  }
  if (input.action === "preview-review") {
    const result = previewSchema.safeParse(data.preview);
    return result.success && result.data.id === input.previewId && result.data.tenantId === input.tenantId && result.data.checksum === input.checksum && result.data.status === "REVIEWED" && Boolean(result.data.approvedAt);
  }
  if (input.action === "domain-claim" || input.action === "domain-challenge" || input.action === "domain-verify") {
    const result = domainSchema.safeParse(data.claim);
    if (!result.success || result.data.tenantId !== input.tenantId || data.customHostActive !== false) return false;
    const row = result.data;
    if (input.action !== "domain-claim" && row.id !== input.claimId) return false;
    if (input.action === "domain-claim") {
      try { if (row.hostname !== new URL("https://" + input.hostname).hostname.toLowerCase().replace(/\.$/, "")) return false; } catch { return false; }
    }
    if (input.action === "domain-verify") return row.challengeVersion === input.challengeVersion && (data.verified === true ? row.status === "VERIFIED" && Boolean(row.verifiedAt && row.verifiedUntil) : data.verified === false && row.status === "PENDING");
    const challenge = data.challenge;
    return row.status === "PENDING" && isObject(challenge) && challenge.type === "TXT" && challenge.recordName === "_naksharix-branding." + row.hostname && typeof challenge.value === "string" && /^naksharix-r31=[A-Za-z0-9_-]{43}$/.test(challenge.value) && challenge.expiresAt === row.challengeExpiresAt;
  }
  if (data.revoked !== true) return false;
  if (input.action === "grant-revoke") return data.grantId === input.grantId;
  if (input.action === "brand-revoke") return data.profileId === input.profileId;
  if (input.action === "preview-revoke") return data.previewId === input.previewId;
  return data.claimId === input.claimId;
}

function previewReceipt(input: R31PreviewInput, data: Receipt) {
  const result = previewSchema.safeParse(data.preview);
  if (!result.success || typeof data.replayed !== "boolean") return false;
  const row = result.data;
  if (row.tenantId !== input.tenantId || row.profileId !== input.profileId || row.requestId !== input.requestId || row.kind !== input.kind || !["PENDING_REVIEW", "REVIEWED"].includes(row.status)) return false;
  return input.kind === "SYNTHETIC" ? row.reportSlug === input.reportSlug && row.language === input.language && row.fixtureVersion === R31_FIXTURE && row.sourceReportId === null && row.sourceChecksum === null : row.sourceReportId === input.sourceReportId && Boolean(row.sourceChecksum);
}

export function BusinessBrandingWorkspace({ admin = false }: { admin?: boolean }) {
  const { locale } = useLanguage(), c = r31WorkspaceCopy[locale];
  const endpoint = admin ? "/api/admin/business-branding" : "/api/business-branding";
  const [registry, setRegistry] = useState<Registry>({ enabled: false, tenants: [] });
  const [selected, setSelected] = useState(""), [loaded, setLoaded] = useState(false), [busy, setBusy] = useState(false), [notice, setNotice] = useState<R31Notice | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null), [pdf, setPdf] = useState<PdfReview | null>(null), [logos, setLogos] = useState<Record<string, string>>({});
  const inFlight = useRef(false), sequence = useRef(0), previewAttempt = useRef<{ key: string; id: string } | null>(null);
  const tenant = registry.tenants.find(row => row.id === selected) ?? registry.tenants[0];
  const active = Boolean(tenant?.status === "ACTIVE" && Date.parse(tenant.contractExpiresAt) > Date.now());
  const grants = tenant?.grants.filter(row => row.status === "ACTIVE" && Date.parse(row.expiresAt) > Date.now()) ?? [];
  const allowed = loaded && registry.enabled && active;
  const canPrepare = allowed && grants.length > 0;
  const approved = tenant?.brands.filter(row => row.status === "APPROVED" && row.approvedAt) ?? [];
  const liveBinding = (row: Preview) => canPrepare && grants.some(grant => grant.id === row.grantId && (row.kind === "SYNTHETIC" || grant.allowOwnedReportDerivatives)) && approved.some(brand => brand.id === row.profileId) && Date.parse(row.expiresAt) > Date.now();

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    const token = ++sequence.current;
    try {
      const response = await fetch(endpoint, { cache: "no-store" }), body = await response.json();
      if (token !== sequence.current) return;
      const parsed = registrySchema.safeParse(body?.data);
      if (!response.ok || !parsed.success) { setLoaded(false); setNotice(response.ok ? "unavailable" : r31ErrorNotice(response.status)); return; }
      setRegistry(parsed.data); setLoaded(true);
      setChallenge(current => current && parsed.data.tenants.some(row => row.id === current.tenantId && row.domains.some(domain => domain.id === current.claimId && domain.challengeVersion === current.version && domain.status === "PENDING")) ? current : null);
      setPdf(current => current && parsed.data.tenants.some(row => row.previews.some(preview => preview.id === current.id && preview.checksum === current.checksum && ["PENDING_REVIEW", "REVIEWED"].includes(preview.status))) ? current : null);
    } catch { if (token === sequence.current) { setLoaded(false); setNotice("unavailable"); } }
  }, [endpoint]);
  const invalidateRequests = useCallback(() => { sequence.current++; }, []);
  useEffect(() => { void refresh(); return invalidateRequests; }, [refresh, invalidateRequests]);
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf.url); }, [pdf]);
  const patchTenant = (tenantId: string, update: (value: Tenant) => Tenant) => setRegistry(previous => ({ ...previous, tenants: previous.tenants.map(row => row.id === tenantId ? update(row) : row) }));

  async function mutate(url: string, input: Action | R31PreviewInput, validate: (data: Receipt) => boolean, confirmed: (data: Receipt) => R31Notice) {
    if (inFlight.current || !loaded) return false;
    inFlight.current = true; sequence.current++; setBusy(true); setNotice(null);
    try {
      const response = await secureFetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), silent: true }), body = await response.json();
      if (!response.ok) { setNotice(r31ErrorNotice(response.status)); if (response.status >= 500) setLoaded(false); return false; }
      if (!isObject(body?.data) || !validate(body.data)) { setNotice("unconfirmed"); setLoaded(false); return false; }
      setNotice(confirmed(body.data)); return true;
    } catch { setNotice("unconfirmed"); setLoaded(false); return false; }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function action(value: unknown) {
    const parsed = (admin ? r31AdminActionSchema : r31OwnerActionSchema).safeParse(value);
    if (!parsed.success) { setNotice("invalid"); return false; }
    const input = parsed.data;
    return mutate(endpoint, input, data => actionReceipt(input, data), data => {
      setPdf(null);
      if (data.brand) patchTenant(input.tenantId, row => ({ ...row, brands: merge(row.brands, brandSchema.parse(data.brand), 50) }));
      if (data.grant) patchTenant(input.tenantId, row => ({ ...row, grants: merge(row.grants.map(grant => ({ ...grant, status: "REVOKED" as const })), grantSchema.parse(data.grant), 50) }));
      if (data.preview) patchTenant(input.tenantId, row => ({ ...row, previews: merge(row.previews, previewSchema.parse(data.preview), 60) }));
      if (data.claim) patchTenant(input.tenantId, row => ({ ...row, domains: merge(row.domains, domainSchema.parse(data.claim), 5) }));
      if (input.action === "brand-revoke") patchTenant(input.tenantId, row => ({ ...row, brands: row.brands.map(brand => brand.id === input.profileId ? { ...brand, status: "REVOKED" } : brand) }));
      if (input.action === "grant-revoke") patchTenant(input.tenantId, row => ({ ...row, grants: row.grants.map(grant => grant.id === input.grantId ? { ...grant, status: "REVOKED" } : grant) }));
      if (input.action === "preview-revoke") patchTenant(input.tenantId, row => ({ ...row, previews: row.previews.map(preview => preview.id === input.previewId ? { ...preview, status: "REVOKED" } : preview) }));
      if (input.action === "domain-revoke") patchTenant(input.tenantId, row => ({ ...row, domains: row.domains.map(domain => domain.id === input.claimId ? { ...domain, status: "REVOKED", verifiedUntil: null } : domain) }));
      if (input.action === "domain-claim" || input.action === "domain-challenge") {
        const claim = domainSchema.parse(data.claim), txt = data.challenge as { recordName: string; value: string; expiresAt: string };
        setChallenge({ tenantId: input.tenantId, claimId: claim.id, version: claim.challengeVersion, ...txt }); return "challengeSaved";
      }
      if (input.action === "domain-verify" || input.action === "domain-revoke") setChallenge(null);
      return input.action.endsWith("-revoke") ? "revoked" : input.action === "domain-verify" ? data.verified ? "dnsVerified" : "dnsPending" : input.action === "brand-draft" ? "brandSaved" : input.action === "brand-approve" ? "approved" : input.action === "preview-review" ? "reviewed" : "saved";
    });
  }
  function revoke(value: unknown) { if (!inFlight.current && window.confirm(c.revokePrompt)) void action(value); }
  async function submitBrand(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!tenant || inFlight.current) return;
    const form = event.currentTarget, fields = new FormData(form), file = fields.get("logo");
    if (!(file instanceof File) || !["image/png", "image/jpeg"].includes(file.type) || !file.size || file.size > R31_MAX_ASSET_INPUT) { setNotice("invalidLogo"); return; }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer()); let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      if (await action({ action: "brand-draft", tenantId: tenant.id, displayName: fields.get("displayName"), licenceReference: fields.get("licenceReference"), logo: { mimeType: file.type, base64: btoa(binary) } })) form.reset();
    } catch { setNotice("invalidLogo"); }
  }
  async function submitPreview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!tenant || inFlight.current) return;
    const fields = new FormData(event.currentTarget), kind = fields.get("kind"), base = { tenantId: tenant.id, profileId: fields.get("profileId") };
    const detail = kind === "OWNED_REPORT" ? { ...base, kind, sourceReportId: fields.get("sourceId"), subjectPermission: fields.has("subjectPermission"), brandingConsent: fields.has("brandingConsent") ? R31_CONSENT : "" } : { ...base, kind, reportSlug: fields.get("reportSlug"), language: fields.get("language") };
    const key = JSON.stringify(detail);
    if (previewAttempt.current?.key !== key) previewAttempt.current = { key, id: crypto.randomUUID() };
    const parsed = r31PreviewSchema.safeParse({ ...detail, requestId: previewAttempt.current.id });
    if (!parsed.success) { setNotice("invalid"); return; }
    const input = parsed.data;
    await mutate("/api/business-branding/previews", input, data => previewReceipt(input, data) && grants.some(grant => grant.id === previewSchema.parse(data.preview).grantId && (input.kind === "SYNTHETIC" || grant.allowOwnedReportDerivatives)), data => {
      patchTenant(input.tenantId, row => ({ ...row, previews: merge(row.previews, previewSchema.parse(data.preview), 60) })); previewAttempt.current = null; return "prepared";
    });
  }
  async function inspect(row: Preview) {
    if (inFlight.current || !loaded || !row.checksum || !row.size) return;
    inFlight.current = true; sequence.current++; setBusy(true); setNotice(null); setPdf(null);
    try {
      const response = await fetch("/api/business-branding/previews/" + encodeURIComponent(row.id), { cache: "no-store" });
      if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "application/pdf" || response.headers.get("x-content-sha256") !== row.checksum || response.headers.get("content-length") !== String(row.size)) throw Error("Unconfirmed private PDF");
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== row.size || bytes.byteLength > 5_242_880 || new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw Error("Unconfirmed private PDF");
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), byte => byte.toString(16).padStart(2, "0")).join("");
      if (digest !== row.checksum) throw Error("Unconfirmed private PDF");
      setPdf({ id: row.id, checksum: digest, url: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })) });
    } catch { setNotice("pdfUnavailable"); } finally { inFlight.current = false; setBusy(false); }
  }

  return <div className="space-y-6" data-branding-workspace={admin ? "admin" : "owner"}>
    <h1 className="font-cinzel text-3xl font-black text-[#70283d]">{admin ? c.adminTitle : c.title}</h1><p>{admin ? c.adminIntroduction : c.introduction}</p>
    <a className="inline-block underline" href={admin ? "/admin/business-integrations" : "/business-workspace"}>{admin ? c.adminBack : c.back}</a>
    {!loaded && !notice ? <p role="status">{c.loading}</p> : null}
    {loaded && !registry.enabled ? <p>{c.disabled}</p> : null}
    {loaded && !registry.tenants.length ? <p>{c.empty}</p> : null}
    {registry.tenants.length ? <label className="block">{c.tenant}<select aria-label={c.tenant} className={selectStyle} value={tenant?.id ?? ""} disabled={busy} onChange={event => { setSelected(event.target.value); setChallenge(null); setPdf(null); setNotice(null); }}>{registry.tenants.map(row => <option key={row.id} value={row.id}>{row.displayName}</option>)}</select></label> : null}
    {tenant ? <div key={tenant.id} className="space-y-6">
      <p>{c.expires}: {r31Date(tenant.contractExpiresAt, locale)}</p>{!active ? <p>{c.inactive}</p> : null}
      <section className={box}><h2 className="text-xl font-bold">{c.grants}</h2>{!grants.length ? <p>{c.noGrant}</p> : null}
        {tenant.grants.map(row => <div key={row.id} className="space-y-2 border-t pt-3"><p>{row.contractReference} · {r31StatusLabel(row.status, locale)} · {r31Date(row.expiresAt, locale)}</p>{row.allowOwnedReportDerivatives ? <p>{c.derivatives}</p> : null}{admin && row.status === "ACTIVE" ? <Button type="button" variant="outline" disabled={busy || !loaded} onClick={() => revoke({ action: "grant-revoke", tenantId: tenant.id, grantId: row.id, confirmed: true })}>{c.revoke}</Button> : null}</div>)}
        {admin && allowed ? <form className="space-y-3 border-t pt-4" onSubmit={event => { event.preventDefault(); const fields = new FormData(event.currentTarget), value = String(fields.get("expiresAt")); if (!Number.isFinite(Date.parse(value + "Z"))) { setNotice("invalid"); return; } void action({ action: "grant", tenantId: tenant.id, scope: R31_SCOPE, contractReference: fields.get("contractReference"), expiresAt: new Date(value + "Z").toISOString(), allowOwnedReportDerivatives: fields.has("derivatives"), ownerConfirmed: fields.has("confirmed") }); }}><h3 className="font-bold">{c.grantTitle}</h3><fieldset disabled={busy} className="space-y-3"><label className="block">{c.contractReference}<Input name="contractReference" required minLength={5} maxLength={160} /></label><label className="block">{c.expiry}<Input name="expiresAt" type="datetime-local" required /></label><label className="flex items-start gap-2"><input type="checkbox" name="derivatives" />{c.derivatives}</label><p>{c.grantDisclosure}</p><label className="flex items-start gap-2"><input type="checkbox" name="confirmed" required />{c.ownerConfirmed}</label><Button>{c.grant}</Button></fieldset></form> : null}
      </section>
      <section className={box}><h2 className="text-xl font-bold">{c.brands}</h2><p>{c.attribution}</p>{!tenant.brands.length ? <p>{c.noBrands}</p> : null}
        {!admin && canPrepare ? <form onSubmit={event => void submitBrand(event)} className="space-y-3"><h3 className="font-bold">{c.brandTitle}</h3><fieldset disabled={busy} className="space-y-3"><label className="block">{c.displayName}<Input name="displayName" minLength={2} maxLength={48} required /></label><label className="block">{c.licence}<Input name="licenceReference" minLength={5} maxLength={160} required /></label><label className="block">{c.logoFile}<input name="logo" type="file" accept="image/png,image/jpeg" className="mt-2 block w-full" required /></label><p className="text-sm">{c.logoHelp}</p><Button>{c.createBrand}</Button></fieldset></form> : null}
        {tenant.brands.map(row => <article key={row.id} className="space-y-3 border-t pt-4" data-brand-id={row.id}><h3 className="font-bold">{row.displayName} · {c.version} {row.version}</h3><p>{r31StatusLabel(row.status, locale)}</p><p>{c.licence}: {row.licenceReference}</p><img alt={c.logo + ": " + row.displayName} src={"/api/business-branding/logos/" + encodeURIComponent(row.id)} width={160} height={160} className="max-h-40 max-w-full object-contain" onLoad={() => setLogos(previous => ({ ...previous, [row.id]: row.assetHash }))} onError={() => setLogos(previous => { const next = { ...previous }; delete next[row.id]; return next; })} />
          {admin && canPrepare && row.status === "DRAFT" ? <form className="space-y-3" onSubmit={event => { event.preventDefault(); const fields = new FormData(event.currentTarget); if (logos[row.id] !== row.assetHash) { setNotice("unavailable"); return; } void action({ action: "brand-approve", tenantId: tenant.id, profileId: row.id, assetHash: row.assetHash, licenceReference: row.licenceReference, licenceReviewed: fields.has("licenceReviewed"), attributionConfirmed: fields.has("attributionConfirmed") }); }}><fieldset disabled={busy || logos[row.id] !== row.assetHash} className="space-y-3"><label className="flex items-start gap-2"><input type="checkbox" name="licenceReviewed" required />{c.licenceReviewed}</label><label className="flex items-start gap-2"><input type="checkbox" name="attributionConfirmed" required />{c.attributionConfirmed}</label><Button>{c.approveBrand}</Button></fieldset></form> : null}
          {row.status !== "REVOKED" ? <Button type="button" variant="outline" disabled={busy || !loaded} onClick={() => revoke({ action: "brand-revoke", tenantId: tenant.id, profileId: row.id, confirmed: true })}>{c.revoke}</Button> : null}
        </article>)}
      </section>
      <section className={box}><h2 className="text-xl font-bold">{c.previews}</h2><p>{c.privateFiles}</p>
        {!admin && canPrepare && approved.length ? <PreviewForm key={tenant.id + grants.map(row => row.id).join(":")} busy={busy} approved={approved} derivative={grants.some(row => row.allowOwnedReportDerivatives)} submit={submitPreview} /> : null}
        {!tenant.previews.length ? <p>{c.noPreviews}</p> : null}
        {tenant.previews.map(row => <article key={row.id} className="space-y-3 border-t pt-4" data-preview-id={row.id}><h3 className="font-bold">{r31ReportLabels[locale][AUTO_REPORT_SLUGS.indexOf(row.reportSlug)]}</h3><p>{row.kind === "SYNTHETIC" ? c.synthetic : c.owned} · {r31StatusLabel(row.status, locale)} · {row.language === "hi" ? "हिन्दी" : row.language === "hinglish" ? "Hinglish" : "English"}</p><p>{c.expires}: {r31Date(row.expiresAt, locale)}</p>{row.checksum ? <p className="break-all text-xs">{c.checksum}: {row.checksum}</p> : null}{row.sourceChecksum ? <p className="break-all text-xs">{c.sourceChecksum}: {row.sourceChecksum}</p> : null}
          {!admin && row.status === "PENDING_REVIEW" ? <p>{c.reviewOnly}</p> : null}
          {!admin && row.status === "REVIEWED" && liveBinding(row) ? <a className="inline-block underline" href={"/api/business-branding/previews/" + encodeURIComponent(row.id)} target="_blank" rel="noopener noreferrer">{c.open}</a> : null}
          {admin && ["PENDING_REVIEW", "REVIEWED"].includes(row.status) && liveBinding(row) ? <Button type="button" disabled={busy} onClick={() => void inspect(row)}>{c.inspect}</Button> : null}
          {admin && pdf?.id === row.id && pdf.checksum === row.checksum && liveBinding(row) ? <div className="space-y-3"><iframe title={c.pdfTitle} src={pdf.url} className="h-[38rem] w-full rounded border" /><a className="underline" href={pdf.url} target="_blank" rel="noopener noreferrer">{c.inspect}</a><Button type="button" variant="outline" disabled={busy} onClick={() => setPdf(null)}>{c.closePdf}</Button>{row.status === "PENDING_REVIEW" ? <form className="space-y-3" onSubmit={event => { event.preventDefault(); const fields = new FormData(event.currentTarget); void action({ action: "preview-review", tenantId: tenant.id, previewId: row.id, checksum: pdf.checksum, contentAndBrandReviewed: fields.has("reviewed") }); }}><label className="flex items-start gap-2"><input type="checkbox" name="reviewed" required disabled={busy} />{c.contentReviewed}</label><Button disabled={busy}>{c.review}</Button></form> : null}</div> : null}
          {admin && !["REVOKED", "EXPIRED"].includes(row.status) ? <Button type="button" variant="outline" disabled={busy || !loaded} onClick={() => revoke({ action: "preview-revoke", tenantId: tenant.id, previewId: row.id, confirmed: true })}>{c.revoke}</Button> : null}
        </article>)}
      </section>
      <section className={box}><h2 className="text-xl font-bold">{c.domains}</h2><p>{c.domainDisclosure}</p>
        {!admin && canPrepare ? <form className="space-y-3" onSubmit={event => { event.preventDefault(); void action({ action: "domain-claim", tenantId: tenant.id, hostname: new FormData(event.currentTarget).get("hostname") }); }}><label className="block">{c.hostname}<Input name="hostname" minLength={4} maxLength={253} required disabled={busy} /></label><Button disabled={busy}>{c.claim}</Button></form> : null}
        {!tenant.domains.length ? <p>{c.noDomains}</p> : null}
        {challenge?.tenantId === tenant.id ? <aside className="space-y-3 rounded border p-4" aria-label={c.challenge}><h3 className="font-bold">{c.challenge}</h3><p>{c.challengeHelp}</p><p>{c.recordName}: <code className="break-all">{challenge.recordName}</code></p><p>{c.recordValue}: <code className="break-all select-all">{challenge.value}</code></p><p>{c.expires}: {r31Date(challenge.expiresAt, locale)}</p><Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(challenge.value).then(() => setNotice("copied")).catch(() => setNotice("copyFailed"))}>{c.copy}</Button></aside> : null}
        {tenant.domains.map(row => <article key={row.id} className="space-y-3 border-t pt-4" data-domain-id={row.id}><h3 className="break-all font-bold">{row.hostname}</h3><p>{r31StatusLabel(row.status, locale)} · {c.challengeVersion} {row.challengeVersion}</p>{row.verifiedUntil ? <p>{c.verifiedUntil}: {r31Date(row.verifiedUntil, locale)}</p> : null}{row.challengeExpiresAt ? <p>{c.expires}: {r31Date(row.challengeExpiresAt, locale)}</p> : null}
          {!admin && canPrepare ? <div className="flex flex-wrap gap-3"><Button type="button" variant="outline" disabled={busy} onClick={() => void action({ action: "domain-challenge", tenantId: tenant.id, claimId: row.id })}>{c.rotate}</Button>{row.status === "PENDING" && row.challengeExpiresAt && Date.parse(row.challengeExpiresAt) > Date.now() ? <Button type="button" disabled={busy} onClick={() => void action({ action: "domain-verify", tenantId: tenant.id, claimId: row.id, challengeVersion: row.challengeVersion })}>{c.verify}</Button> : null}</div> : null}
          {!admin && row.status !== "REVOKED" ? <Button type="button" variant="outline" disabled={busy || !loaded} onClick={() => revoke({ action: "domain-revoke", tenantId: tenant.id, claimId: row.id, confirmed: true })}>{c.revoke}</Button> : null}
        </article>)}
      </section>
    </div> : null}
    {notice ? <p role="status" aria-live="polite" className="rounded border p-3">{c[notice]}</p> : null}
    <Button type="button" variant="outline" disabled={busy} onClick={() => { setNotice(null); void refresh(); }}>{c.refresh}</Button>
  </div>;
}

function PreviewForm({ busy, approved, derivative, submit }: { busy: boolean; approved: Brand[]; derivative: boolean; submit: (event: React.FormEvent<HTMLFormElement>) => Promise<void> }) {
  const { locale } = useLanguage(), c = r31WorkspaceCopy[locale], [kind, setKind] = useState("SYNTHETIC");
  return <form className="space-y-3" onSubmit={event => void submit(event)}><h3 className="font-bold">{c.createPreview}</h3><fieldset disabled={busy} className="space-y-3"><label className="block">{c.profile}<select aria-label={c.profile} className={selectStyle} name="profileId" required defaultValue=""><option value="">{c.select}</option>{approved.map(row => <option key={row.id} value={row.id}>{row.displayName} · {c.version} {row.version}</option>)}</select></label><label className="block">{c.kind}<select aria-label={c.kind} className={selectStyle} name="kind" value={kind} onChange={event => setKind(event.target.value)}><option value="SYNTHETIC">{c.synthetic}</option>{derivative ? <option value="OWNED_REPORT">{c.owned}</option> : null}</select></label>
    {kind === "SYNTHETIC" ? <><label className="block">{c.report}<select aria-label={c.report} className={selectStyle} name="reportSlug">{AUTO_REPORT_SLUGS.map((slug, index) => <option key={slug} value={slug}>{r31ReportLabels[locale][index]}</option>)}</select></label><label className="block">{c.language}<select aria-label={c.language} className={selectStyle} name="language" defaultValue={locale}><option value="hi">हिन्दी</option><option value="en">English</option><option value="hinglish">Hinglish</option></select></label></> : <><p>{c.ownedHelp}</p><label className="block">{c.sourceId}<Input name="sourceId" required maxLength={100} /></label><label className="flex items-start gap-2"><input type="checkbox" name="subjectPermission" required />{c.subjectPermission}</label><label className="flex items-start gap-2"><input type="checkbox" name="brandingConsent" required />{c.brandingConsent}</label></>}
    <Button>{c.prepare}</Button></fieldset></form>;
}
