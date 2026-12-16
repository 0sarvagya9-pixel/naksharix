-- Invoked by qa-verified-search-migrations.sql in its disposable pg_temp schema.
-- Use prior actual source, document and application snapshots. The alias table
-- holds only synthetic collision fixtures for this migration's negative checks.
\i prisma/migrations/20261203200000_application_search_placements/migration.sql
\i prisma/migrations/20261203200010_verified_application_search_terms/migration.sql
CREATE TEMP TABLE "PreviewAnswerAlias" (revision text, locale text, key text, target text);
CREATE TEMP VIEW heading_qa_rows AS
SELECT 'source' AS kind, to_jsonb(s) AS content, s.xmin::text AS version FROM "PublicSearchSource" s
UNION ALL SELECT 'document', to_jsonb(d), d.xmin::text FROM "PublicSearchDocument" d
UNION ALL SELECT 'placement', to_jsonb(p), p.xmin::text FROM "PublicSearchPlacement" p;
CREATE TEMP TABLE before_heading_import AS SELECT * FROM heading_qa_rows;
\i prisma/migrations/20261204041500_receipted_public_search_headings/migration.sql
DO $$
BEGIN
  IF EXISTS (SELECT * FROM before_heading_import EXCEPT SELECT * FROM heading_qa_rows)
    OR (SELECT count(*) FROM "PublicSearchSource") <> 116
    OR (SELECT count(*) FROM "PublicSearchDocument") <> 116
    OR (SELECT count(*) FROM "PublicSearchPlacement") <> 306 THEN
    RAISE EXCEPTION 'Public heading migration changed an earlier record or missed an eligible placement';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "PublicSearchPlacement" p JOIN "PublicSearchSource" s USING(path)
    LEFT JOIN "PublicSearchDocument" d ON d.path=p.path AND d."runId"=s."runId"
    WHERE NOT EXISTS (SELECT 1 FROM before_heading_import old WHERE old.kind='placement' AND old.content=to_jsonb(p))
      AND (d.path IS NULL OR d.locale IS DISTINCT FROM p.locale OR length(d.title)=0 OR length(d.summary)=0)
  ) THEN RAISE EXCEPTION 'New heading lacks a current document in the same language'; END IF;
END $$;
CREATE TEMP TABLE after_heading_import AS SELECT * FROM heading_qa_rows;
\i prisma/migrations/20261204041500_receipted_public_search_headings/migration.sql
DO $$
BEGIN
  IF EXISTS (SELECT * FROM after_heading_import EXCEPT SELECT * FROM heading_qa_rows)
     OR EXISTS (SELECT * FROM heading_qa_rows EXCEPT SELECT * FROM after_heading_import) THEN
    RAISE EXCEPTION 'Replaying the public heading migration changed database rows';
  END IF;
END $$;

-- Exercise independent stale-hash/timestamp, document-locale and alias cases.
DELETE FROM "PublicSearchPlacement" WHERE locale='en' AND term IN
  ('what is naksharix','bhakoot calculator','kundli generator','free manglik calculator','free lagna calculator');
UPDATE "PublicSearchSource" SET "pageHash"=repeat('0',64) WHERE path='/about';
UPDATE "PublicSearchSource" SET "checkedAt"='infinity' WHERE path='/free-calculators/bhakoot-calculator';
UPDATE "PublicSearchDocument" SET locale='hi' WHERE path='/kundli';
INSERT INTO "PreviewAnswerAlias" VALUES ('fixture','en',encode(sha256(convert_to('free manglik calculator','UTF8')),'hex'),'fixture');
INSERT INTO "PublicSearchPlacement" (locale,term,path,field) VALUES ('en','free lagna calculator','/about','heading');
\i prisma/migrations/20261204041500_receipted_public_search_headings/migration.sql
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "PublicSearchPlacement" WHERE locale='en' AND term IN
      ('what is naksharix','bhakoot calculator','kundli generator','free manglik calculator')) OR
     EXISTS (SELECT 1 FROM "PublicSearchPlacement" WHERE locale='en' AND term='free lagna calculator' AND path<>'/about') THEN
    RAISE EXCEPTION 'Stale source, locale mismatch or already-owned term was silently admitted';
  END IF;
END $$;
