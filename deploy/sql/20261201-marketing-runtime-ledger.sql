-- NAKSHARIX marketing schema only. Never enable billing without verified evidence.
BEGIN;
CREATE SCHEMA IF NOT EXISTS nx_marketing;
REVOKE ALL ON SCHEMA nx_marketing FROM PUBLIC;
CREATE TABLE IF NOT EXISTS nx_marketing.runtime_control (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), enabled boolean NOT NULL DEFAULT false, cycle_id text, verified_at timestamptz, expires_at timestamptz, remaining_cents integer CHECK(remaining_cents >= 0), daily_cap_cents integer CHECK(daily_cap_cents BETWEEN 1 AND 100), cycle_cap_cents integer CHECK(cycle_cap_cents BETWEEN 1 AND 2000), same_organization boolean NOT NULL DEFAULT false, no_paid_fallback boolean NOT NULL DEFAULT false, auto_recharge_off boolean NOT NULL DEFAULT false, hard_limit_verified boolean NOT NULL DEFAULT false, pricing_verified boolean NOT NULL DEFAULT false, billing_evidence text, hard_limit_evidence text, CHECK(NOT enabled OR (cycle_id IS NOT NULL AND verified_at IS NOT NULL AND expires_at IS NOT NULL AND remaining_cents IS NOT NULL AND daily_cap_cents IS NOT NULL AND cycle_cap_cents IS NOT NULL AND same_organization AND no_paid_fallback AND auto_recharge_off AND hard_limit_verified AND pricing_verified AND length(billing_evidence)>7 AND length(hard_limit_evidence)>7 AND billing_evidence IS NOT NULL AND hard_limit_evidence IS NOT NULL)));
INSERT INTO nx_marketing.runtime_control(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS nx_marketing.credit_ledger (job_id text PRIMARY KEY CHECK(job_id ~ '^[a-z0-9][a-z0-9-]{2,64}$'), cycle_id text NOT NULL, reservation_day date NOT NULL, reserved_cents integer NOT NULL CHECK(reserved_cents IN (5,25)), status text NOT NULL CHECK(status IN ('reserved','unknown','completed','reconciled')), evidence text, inherited boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), reconciliation_reference text, reconciled_at timestamptz, result_json jsonb, CHECK(status <> 'reconciled' OR (reconciliation_reference IS NOT NULL AND length(reconciliation_reference)>7 AND reconciled_at IS NOT NULL)));
INSERT INTO nx_marketing.credit_ledger(job_id,cycle_id,reservation_day,reserved_cents,status,evidence,inherited) VALUES
('aeo-dasha-education','promotional-grant-20261204','2026-12-01',5,'completed','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok',true),
('analytics-priority-review','promotional-grant-20261204','2026-12-01',5,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j',true),
('conversion-yearly-report','promotional-grant-20261204','2026-12-01',5,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j',true),
('creative-kundli-editorial','promotional-grant-20261204','2026-12-01',25,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j',true),
('email-report-discovery','promotional-grant-20261204','2026-12-01',5,'completed','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok',true),
('partnership-wedding-editorial','promotional-grant-20261204','2026-12-01',5,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j',true),
('seo-hindi-kundli','promotional-grant-20261204','2026-12-01',5,'completed','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok',true),
('seo-numerology-en','promotional-grant-20261204','2026-12-01',5,'completed','dpl_27zsPKBH9T1UD5NdqBB4AFqPqBr7',true),
('social-love-horoscope','promotional-grant-20261204','2026-12-01',5,'completed','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok',true),
('video-numerology-explainer','promotional-grant-20261204','2026-12-01',5,'unknown','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok',true),
('video-numerology-explainer-rev1','promotional-grant-20261204','2026-12-01',5,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j',true)
ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS nx_marketing.approved_jobs (job_id text PRIMARY KEY CHECK(job_id ~ '^[a-z0-9][a-z0-9-]{2,64}$'), campaign jsonb NOT NULL, approved_at timestamptz NOT NULL DEFAULT now(), approval_reference text NOT NULL CHECK(length(approval_reference)>7), active boolean NOT NULL DEFAULT true, CHECK(campaign->>'id'=job_id), CHECK(campaign->>'channel' IN ('seo','aeo','social','email','video','partnership','conversion','analytics','image')));
CREATE OR REPLACE FUNCTION nx_marketing.finish_job(p_job text, p_status text, p_result jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'nx_marketing'
AS $function$
DECLARE n integer;
BEGIN
IF p_status NOT IN ('completed','unknown') OR p_result IS NULL OR jsonb_typeof(p_result)<>'object' OR octet_length(p_result::text)>60000 THEN RETURN false; END IF;
IF p_status='completed' AND (p_result->>'status' IS DISTINCT FROM 'DRAFT_REQUIRES_REVIEW' OR p_result->>'jobId' IS DISTINCT FROM p_job OR coalesce(p_result->>'providerResponseId','') !~ '^resp_[A-Za-z0-9_-]+$') THEN RETURN false; END IF;
UPDATE nx_marketing.credit_ledger SET status=p_status,result_json=p_result WHERE job_id=p_job AND NOT inherited AND status='reserved';
GET DIAGNOSTICS n=ROW_COUNT; RETURN n=1;
END
$function$;

CREATE OR REPLACE FUNCTION nx_marketing.history_intact()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'nx_marketing'
AS $function$
SELECT (SELECT count(*) FROM nx_marketing.credit_ledger WHERE inherited)=11
AND NOT EXISTS (SELECT 1 FROM (VALUES ('seo-numerology-en',5,'completed','dpl_27zsPKBH9T1UD5NdqBB4AFqPqBr7'),('social-love-horoscope',5,'completed','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok'),('seo-hindi-kundli',5,'completed','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok'),('aeo-dasha-education',5,'completed','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok'),('email-report-discovery',5,'completed','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok'),('video-numerology-explainer',5,'unknown','dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok'),('partnership-wedding-editorial',5,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j'),('conversion-yearly-report',5,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j'),('analytics-priority-review',5,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j'),('video-numerology-explainer-rev1',5,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j'),('creative-kundli-editorial',25,'completed','dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j')) AS e(id,cents,status,evidence)
LEFT JOIN nx_marketing.credit_ledger l ON l.job_id=e.id
WHERE l.job_id IS NULL OR l.inherited IS DISTINCT FROM true OR l.cycle_id IS DISTINCT FROM 'promotional-grant-20261204' OR l.reservation_day IS DISTINCT FROM DATE '2026-12-01' OR l.reserved_cents IS DISTINCT FROM e.cents OR l.evidence IS DISTINCT FROM e.evidence OR (CASE WHEN e.status='completed' THEN l.status<>'completed' ELSE l.status NOT IN ('unknown','reconciled') END))
$function$;

CREATE OR REPLACE FUNCTION nx_marketing.reserve_job(p_job text)
 RETURNS TABLE(allowed boolean, reason text, job jsonb, cents integer)
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'nx_marketing'
AS $function$
DECLARE c nx_marketing.runtime_control%ROWTYPE; j jsonb; cost integer; total bigint; today bigint; t timestamptz:=clock_timestamp(); d date:=(clock_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
SELECT * INTO c FROM nx_marketing.runtime_control WHERE singleton FOR UPDATE;
IF NOT FOUND OR c.enabled IS DISTINCT FROM true THEN RETURN QUERY SELECT false,'DISABLED'::text,NULL::jsonb,0; RETURN; END IF;
IF c.verified_at IS NULL OR c.verified_at>t OR c.verified_at<t-interval '6 hours' OR c.expires_at IS NULL OR c.expires_at<=t+interval '1 minute' THEN RETURN QUERY SELECT false,'STALE_OR_EXPIRED_GRANT'::text,NULL::jsonb,0; RETURN; END IF;
IF NOT (c.same_organization AND c.no_paid_fallback AND c.auto_recharge_off AND c.hard_limit_verified AND c.pricing_verified) OR c.cycle_id IS NULL OR c.cycle_id !~ '^[A-Za-z0-9-]{5,80}$' OR c.billing_evidence IS NULL OR c.hard_limit_evidence IS NULL OR c.remaining_cents IS NULL OR c.daily_cap_cents IS NULL OR c.cycle_cap_cents IS NULL THEN RETURN QUERY SELECT false,'BILLING_EVIDENCE_MISSING'::text,NULL::jsonb,0; RETURN; END IF;
IF NOT nx_marketing.history_intact() THEN RETURN QUERY SELECT false,'HISTORY_MISSING'::text,NULL::jsonb,0; RETURN; END IF;
IF EXISTS(SELECT 1 FROM nx_marketing.credit_ledger WHERE status IN ('reserved','unknown')) THEN RETURN QUERY SELECT false,'UNRESOLVED_REQUEST'::text,NULL::jsonb,0; RETURN; END IF;
IF EXISTS(SELECT 1 FROM nx_marketing.credit_ledger WHERE job_id=p_job) THEN RETURN QUERY SELECT false,'DUPLICATE_JOB'::text,NULL::jsonb,0; RETURN; END IF;
SELECT campaign INTO j FROM nx_marketing.approved_jobs WHERE job_id=p_job AND active;
IF NOT FOUND OR j->>'id' IS DISTINCT FROM p_job OR j->>'channel' IS NULL THEN RETURN QUERY SELECT false,'UNAPPROVED_JOB'::text,NULL::jsonb,0; RETURN; END IF;
IF j->>'channel'='image' THEN RETURN QUERY SELECT false,'IMAGE_REQUIRES_SEPARATE_REVIEW'::text,NULL::jsonb,0; RETURN; END IF;
cost:=5;
SELECT coalesce(sum(reserved_cents),0) INTO total FROM nx_marketing.credit_ledger WHERE cycle_id=c.cycle_id;
SELECT coalesce(sum(reserved_cents),0) INTO today FROM nx_marketing.credit_ledger WHERE reservation_day=d;
IF total+cost>least(c.cycle_cap_cents,c.remaining_cents-100) OR today+cost>c.daily_cap_cents THEN RETURN QUERY SELECT false,'RESERVE_LIMIT'::text,NULL::jsonb,0; RETURN; END IF;
INSERT INTO nx_marketing.credit_ledger(job_id,cycle_id,reservation_day,reserved_cents,status) VALUES(p_job,c.cycle_id,d,cost,'reserved');
RETURN QUERY SELECT true,'RESERVED'::text,j,cost;
END
$function$;

CREATE OR REPLACE FUNCTION nx_marketing.runtime_status()
 RETURNS TABLE(enabled boolean, history_intact boolean, entries integer, reserved_cents integer, unresolved integer, approved_pending integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'nx_marketing'
AS $function$
SELECT c.enabled,nx_marketing.history_intact(),(SELECT count(*)::int FROM nx_marketing.credit_ledger),(SELECT coalesce(sum(l.reserved_cents),0)::int FROM nx_marketing.credit_ledger l),(SELECT count(*)::int FROM nx_marketing.credit_ledger l WHERE l.status IN ('unknown','reserved')),(SELECT count(*)::int FROM nx_marketing.approved_jobs j WHERE j.active AND NOT EXISTS(SELECT 1 FROM nx_marketing.credit_ledger l WHERE l.job_id=j.job_id)) FROM nx_marketing.runtime_control c WHERE c.singleton
$function$;
REVOKE ALL ON ALL TABLES IN SCHEMA nx_marketing FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA nx_marketing FROM PUBLIC;
COMMIT;
