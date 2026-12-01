-- Additional finite promotional-credit qualification only; normal runtime remains disabled.
-- This creates a disabled permit, not a provider hard-limit assertion.
BEGIN;
CREATE TABLE IF NOT EXISTS nx_marketing.credit_only_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), enabled boolean NOT NULL DEFAULT false,
 cycle_id text NOT NULL CHECK(cycle_id='promotional-grant-20261204'),
 balance_verified_at timestamptz NOT NULL, no_paid_plan_verified_at timestamptz NOT NULL,
 evidence_valid_until timestamptz NOT NULL, grant_stop_at timestamptz NOT NULL,
 remaining_cents integer NOT NULL CHECK(remaining_cents=2196), max_extra_cents integer NOT NULL CHECK(max_extra_cents=10),
 historical_reserve_cents integer NOT NULL CHECK(historical_reserve_cents=75),
 daily_cap_cents integer NOT NULL CHECK(daily_cap_cents=100), cycle_cap_cents integer NOT NULL CHECK(cycle_cap_cents=2000),
 buffer_cents integer NOT NULL CHECK(buffer_cents=100), no_paid_plan_observed boolean NOT NULL CHECK(no_paid_plan_observed),
 provider_hard_limit_verified boolean NOT NULL DEFAULT false CHECK(NOT provider_hard_limit_verified),
 evidence_reference text NOT NULL CHECK(length(evidence_reference)>10),
 permit_sha text CHECK(permit_sha ~ '^[0-9a-f]{40}$'),
 CHECK(evidence_valid_until<=balance_verified_at+interval '6 hours' AND evidence_valid_until<=no_paid_plan_verified_at+interval '6 hours' AND evidence_valid_until<=grant_stop_at),
 CHECK(NOT enabled OR permit_sha IS NOT NULL)
);
INSERT INTO nx_marketing.credit_only_control(singleton,enabled,cycle_id,balance_verified_at,no_paid_plan_verified_at,evidence_valid_until,grant_stop_at,remaining_cents,max_extra_cents,historical_reserve_cents,daily_cap_cents,cycle_cap_cents,buffer_cents,no_paid_plan_observed,provider_hard_limit_verified,evidence_reference) VALUES(true,false,'promotional-grant-20261204','2026-12-01T02:58:34Z','2026-12-01T03:09:44Z','2026-12-01T08:58:34Z','2026-12-03T18:30:00Z',2196,10,75,100,2000,100,true,false,'Owner screenshots 1 December 2026; balance and no paid plan; hard limit not verified') ON CONFLICT DO NOTHING;
INSERT INTO nx_marketing.approved_jobs(job_id,campaign,approval_reference) VALUES
('social-kundli-matching-reflection-20261201','{"id":"social-kundli-matching-reflection-20261201","brief":"Write one concise Instagram carousel caption and 3 educational slide ideas explaining that Kundli matching is a traditional framework for reflection and not a verdict on a relationship. No guarantee, price, medical advice, real dates or URL. Mention a free tool and optional Couple Kundli report. Editorial draft only.","facts":["The free Kundli matching tool and a paid Couple Kundli report are listed by Naksharix.","Emphasize communication, informed personal decisions and symbolic reflection."],"offer":"/reports/couple-kundli","topic":"Understanding Kundli matching","locale":"hinglish","channel":"social","landing":"/kundli-matching"}'::jsonb,'Owner-authorized finite marketing draft qualification 2026-12-01'),
('social-lo-shu-free-tool-20261201','{"id":"social-lo-shu-free-tool-20261201","brief":"Write a simple Hindi Instagram educational caption with three short myth-versus-fact prompts about the traditional nine-cell Lo Shu grid. No calculations, guarantee, price, external links or claims about life outcomes. Invite users to learn about the free tool and optional report. Draft only.","facts":["Lo Shu is a traditional symbolic framework.","Avoid unsupported calculations and any promise of outcomes."],"offer":"/reports/numerology-lo-shu-report","topic":"Lo Shu free calculator and numerology reading","locale":"hi","channel":"social","landing":"/free-calculators/lo-shu-grid-calculator"}'::jsonb,'Owner-authorized finite marketing draft qualification 2026-12-01')
ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION nx_marketing.reserve_credit_only(p_job text, p_sha text)
 RETURNS TABLE(allowed boolean, reason text, job jsonb, cents integer)
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'nx_marketing'
AS $function$
DECLARE c nx_marketing.credit_only_control%ROWTYPE; j jsonb; normal_enabled boolean; t timestamptz:=clock_timestamp(); d date:=(clock_timestamp() AT TIME ZONE 'UTC')::date; total bigint; today bigint;
BEGIN
SELECT enabled INTO normal_enabled FROM nx_marketing.runtime_control WHERE singleton FOR UPDATE;
IF NOT FOUND OR normal_enabled IS DISTINCT FROM false THEN RETURN QUERY SELECT false,'NORMAL_RUNTIME_NOT_DISABLED'::text,NULL::jsonb,0; RETURN; END IF;
SELECT * INTO c FROM nx_marketing.credit_only_control WHERE singleton FOR UPDATE;
IF NOT FOUND OR c.enabled IS DISTINCT FROM true THEN RETURN QUERY SELECT false,'CREDIT_ONLY_DISABLED'::text,NULL::jsonb,0; RETURN; END IF;
IF p_sha IS NULL OR p_sha IS DISTINCT FROM c.permit_sha THEN RETURN QUERY SELECT false,'EXACT_PERMIT_REQUIRED'::text,NULL::jsonb,0; RETURN; END IF;
IF c.balance_verified_at>t OR c.no_paid_plan_verified_at>t OR t>=least(c.evidence_valid_until,c.grant_stop_at)-interval '2 minutes' THEN RETURN QUERY SELECT false,'EVIDENCE_OR_GRANT_EXPIRED'::text,NULL::jsonb,0; RETURN; END IF;
IF NOT nx_marketing.history_intact() THEN RETURN QUERY SELECT false,'HISTORY_MISSING'::text,NULL::jsonb,0; RETURN; END IF;
-- A single documented historical failure remains fully reserved, not reconciled.
IF EXISTS(SELECT 1 FROM nx_marketing.credit_ledger l WHERE l.status IN ('unknown','reserved') AND NOT(l.inherited AND l.job_id='video-numerology-explainer' AND l.status='unknown' AND l.reserved_cents=5)) THEN RETURN QUERY SELECT false,'NEW_UNRESOLVED_REQUEST'::text,NULL::jsonb,0; RETURN; END IF;
IF p_job NOT IN ('social-kundli-matching-reflection-20261201','social-lo-shu-free-tool-20261201') THEN RETURN QUERY SELECT false,'JOB_OUTSIDE_FINITE_SCOPE'::text,NULL::jsonb,0; RETURN; END IF;
IF EXISTS(SELECT 1 FROM nx_marketing.credit_ledger l WHERE l.job_id=p_job) THEN RETURN QUERY SELECT false,'DUPLICATE_JOB'::text,NULL::jsonb,0; RETURN; END IF;
SELECT campaign INTO j FROM nx_marketing.approved_jobs WHERE job_id=p_job AND active;
IF NOT FOUND OR j->>'id' IS DISTINCT FROM p_job OR j->>'channel' IS DISTINCT FROM 'social' THEN RETURN QUERY SELECT false,'UNAPPROVED_JOB'::text,NULL::jsonb,0; RETURN; END IF;
SELECT coalesce(sum(reserved_cents),0) INTO total FROM nx_marketing.credit_ledger WHERE cycle_id=c.cycle_id;
SELECT coalesce(sum(reserved_cents),0) INTO today FROM nx_marketing.credit_ledger WHERE reservation_day=d;
IF total+5>least(c.historical_reserve_cents+c.max_extra_cents,c.cycle_cap_cents,c.remaining_cents-c.buffer_cents) OR today+5>c.daily_cap_cents THEN RETURN QUERY SELECT false,'RESERVE_LIMIT'::text,NULL::jsonb,0; RETURN; END IF;
INSERT INTO nx_marketing.credit_ledger(job_id,cycle_id,reservation_day,reserved_cents,status,evidence) VALUES(p_job,c.cycle_id,d,5,'reserved','credit-only exact-SHA: '||p_sha);
RETURN QUERY SELECT true,'RESERVED'::text,j,5;
END
$function$;
REVOKE ALL ON TABLE nx_marketing.credit_only_control FROM PUBLIC;
REVOKE ALL ON FUNCTION nx_marketing.reserve_credit_only(text,text) FROM PUBLIC;
COMMIT;
