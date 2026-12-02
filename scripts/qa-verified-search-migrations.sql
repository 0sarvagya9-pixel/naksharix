-- The disposable rehearsal opens one session. All migration objects in this
-- probe are session-local, including tables created by the original DDL.
CREATE TEMP TABLE search_session_marker (id integer);
SET search_path TO pg_temp;

\i prisma/migrations/20261202080000_verified_search_placements/migration.sql
\i prisma/migrations/20261202080010_initial_verified_search_terms/migration.sql
\i prisma/migrations/20261202080020_search_result_descriptions/migration.sql

DO $$
BEGIN
  IF (SELECT count(*) FROM "PublicSearchSource") <> 108
     OR (SELECT count(*) FROM "PublicSearchPlacement") <> 183
     OR (SELECT count(*) FROM "PublicSearchDocument") <> 108 THEN
    RAISE EXCEPTION 'The initial verified search migration counts differ from their public-page evidence';
  END IF;
  IF (SELECT count(*)
      FROM "PublicSearchPlacement" p JOIN "PublicSearchSource" s USING (path)
      JOIN "PublicSearchDocument" d ON d.path = s.path AND d."runId" = s."runId" AND d.locale = p.locale
      WHERE length(d.title) > 0 AND length(d.summary) > 0 AND length(d."domHash") = 64) <> 183 THEN
    RAISE EXCEPTION 'A verified placement has no matching localized document';
  END IF;
END $$;

CREATE TEMP TABLE previous_receipts AS SELECT path, xmin::text AS version FROM "PublicSearchSource";
\i prisma/migrations/20261202080010_initial_verified_search_terms/migration.sql
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "PublicSearchSource" s JOIN previous_receipts p USING (path)
             WHERE s.xmin::text <> p.version) THEN
    RAISE EXCEPTION 'Same-receipt replay rewrote previously verified pages';
  END IF;
END $$;

UPDATE "PublicSearchSource" SET "runId" = 'fixture-newer-receipt', "checkedAt" = 'infinity' WHERE path = '/reports';
DELETE FROM "PublicSearchPlacement" WHERE path = '/reports';
INSERT INTO "PublicSearchPlacement" VALUES ('en','fixture newer term','/reports','heading');
\i prisma/migrations/20261202080010_initial_verified_search_terms/migration.sql
DO $$
BEGIN
  IF (SELECT count(*) FROM "PublicSearchPlacement" WHERE path = '/reports') <> 1
     OR NOT EXISTS (SELECT 1 FROM "PublicSearchPlacement" WHERE path = '/reports' AND term = 'fixture newer term')
     OR EXISTS (SELECT 1 FROM "PublicSearchDocument" d JOIN "PublicSearchSource" s USING (path)
                WHERE s.path = '/reports' AND d."runId" = s."runId") THEN
    RAISE EXCEPTION 'An older seed replaced a newer page or exposed its stale document';
  END IF;
END $$;
