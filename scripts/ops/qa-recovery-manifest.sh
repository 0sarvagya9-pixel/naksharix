#!/usr/bin/env bash
# CI provides a new disposable PostgreSQL 17 container. No external credentials are accepted.
set -euo pipefail
test "${QA_DISPOSABLE_POSTGRES:-}" = 1
test "${PGHOST:-}" = 127.0.0.1
test "${PGUSER:-}" = postgres
q=$(mktemp -d)
trap 'rm -rf -- "$q"' EXIT
script_dir=$(cd -- "$(dirname -- "$0")" && pwd)
createdb qa_recovery_source
createdb qa_recovery_restored
psql -Xq -d qa_recovery_source -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE public.parent (id int primary key, payload jsonb);
CREATE SCHEMA nx_marketing;
CREATE TYPE nx_marketing.job_state AS ENUM ('draft','ready');
CREATE FUNCTION nx_marketing.pass_row() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
CREATE TABLE nx_marketing.fixture (id serial primary key, parent int references public.parent(id), stamp timestamptz, payload text);
CREATE INDEX fixture_ts ON nx_marketing.fixture(stamp);
CREATE TRIGGER fixture_change BEFORE UPDATE ON nx_marketing.fixture FOR EACH ROW EXECUTE FUNCTION nx_marketing.pass_row();
CREATE POLICY fixture_visibility ON nx_marketing.fixture FOR SELECT USING (parent IS NOT NULL);
-- BETWEEN is initially an inner AND node; pg_restore reparses its rendered
-- comparisons and can flatten that node without changing the CHECK's meaning.
CREATE TABLE nx_marketing.constraint_fixture (
  price int, total bigint, units int, flag_a boolean, flag_b boolean, flag_c boolean,
  CONSTRAINT constraint_bounds CHECK (price BETWEEN 0 AND 100000 AND total BETWEEN 0 AND 9007199254740991 AND total = units::bigint * price::bigint),
  CONSTRAINT constraint_grouping CHECK ((flag_a OR flag_b) AND flag_c)
);
INSERT INTO public.parent VALUES (1,'{"key":["value"]}');
INSERT INTO nx_marketing.fixture(parent,stamp,payload) VALUES(1,now(),'synthetic'),(1,now(),'synthetic');
INSERT INTO nx_marketing.constraint_fixture VALUES (100,200,2,true,false,true);
SQL
export BACKUP_DATABASE_URL=postgresql://postgres@127.0.0.1:${PGPORT:-5432}/qa_recovery_source
PGOPTIONS='-c default_transaction_read_only=on' bash "$script_dir"/stream-verified-backup.sh "$q" >"$q/archive"
pg_restore --exit-on-error --no-owner --no-privileges -d qa_recovery_restored "$q/archive"
proof() { psql -XqAt -v ON_ERROR_STOP=1 -d qa_recovery_restored -f "$script_dir"/recovery-manifest.sql | sha256sum | cut -d' ' -f1; }
expected=$(cat "$q/source.sha256")
test "$(proof)" = "$expected"
echo 'PostgreSQL 17.12 same-snapshot archive, all-schema restore digest: PASS'
echo 'BETWEEN CHECK survives actual dump/reparse without a false mismatch: PASS'
psql -Xq -d qa_recovery_restored -v ON_ERROR_STOP=1 -c 'ALTER TABLE nx_marketing.constraint_fixture DROP CONSTRAINT constraint_bounds'
test "$(proof)" != "$expected"
echo 'Missing CHECK constraint: DETECTED'
psql -Xq -d qa_recovery_restored -v ON_ERROR_STOP=1 -c 'ALTER TABLE nx_marketing.constraint_fixture ADD CONSTRAINT constraint_bounds CHECK (price BETWEEN 0 AND 100001 AND total BETWEEN 0 AND 9007199254740991 AND total = units::bigint * price::bigint)'
test "$(proof)" != "$expected"
echo 'Changed CHECK bound: DETECTED'
psql -Xq -d qa_recovery_restored -v ON_ERROR_STOP=1 <<'SQL'
ALTER TABLE nx_marketing.constraint_fixture DROP CONSTRAINT constraint_bounds;
ALTER TABLE nx_marketing.constraint_fixture ADD CONSTRAINT constraint_bounds CHECK (price BETWEEN 0 AND 100000 AND total BETWEEN 0 AND 9007199254740991 AND total = units::bigint * price::bigint) NOT VALID;
SQL
test "$(proof)" != "$expected"
echo 'Unvalidated CHECK constraint: DETECTED'
psql -Xq -d qa_recovery_restored -v ON_ERROR_STOP=1 -c 'ALTER TABLE nx_marketing.constraint_fixture VALIDATE CONSTRAINT constraint_bounds'
test "$(proof)" = "$expected"
psql -Xq -d qa_recovery_restored -v ON_ERROR_STOP=1 <<'SQL'
ALTER TABLE nx_marketing.constraint_fixture DROP CONSTRAINT constraint_grouping;
ALTER TABLE nx_marketing.constraint_fixture ADD CONSTRAINT constraint_grouping CHECK (flag_a OR (flag_b AND flag_c));
SQL
test "$(proof)" != "$expected"
echo 'Changed AND/OR CHECK grouping: DETECTED'
psql -Xq -d qa_recovery_restored -v ON_ERROR_STOP=1 <<'SQL'
ALTER TABLE nx_marketing.constraint_fixture DROP CONSTRAINT constraint_grouping;
ALTER TABLE nx_marketing.constraint_fixture ADD CONSTRAINT constraint_grouping CHECK ((flag_a OR flag_b) AND flag_c);
SQL
test "$(proof)" = "$expected"
psql -Xq -d qa_recovery_restored -c "UPDATE nx_marketing.fixture SET payload='different' WHERE id=1"
test "$(proof)" != "$expected"
echo 'Marketing-row change with identical counts: DETECTED'
psql -Xq -d qa_recovery_restored -c "UPDATE nx_marketing.fixture SET payload='synthetic' WHERE id=1"
test "$(proof)" = "$expected"
psql -Xq -d qa_recovery_restored -c 'DROP INDEX nx_marketing.fixture_ts'
test "$(proof)" != "$expected"
echo 'Missing index: DETECTED'
psql -Xq -d qa_recovery_restored -c 'CREATE INDEX fixture_ts ON nx_marketing.fixture(stamp)'
test "$(proof)" = "$expected"
export PGDATABASE=qa_recovery_restored
seqcheck() { bash "$script_dir"/verify-restored-sequences.sh "$1" "$q" <"$q/archive"; }
seqcheck index
seqcheck compare
psql -Xq -d qa_recovery_restored -c "SELECT setval('nx_marketing.fixture_id_seq',99)" >/dev/null
test "$(proof)" = "$expected"
if seqcheck compare; then echo 'invalid sequence accepted' >&2; exit 1; fi
seqcheck compare
echo 'Sequence state mismatch: DETECTED'
psql -Xq -d qa_recovery_restored -c "SELECT setval('nx_marketing.fixture_id_seq',2)" >/dev/null
test "$(proof)" = "$expected"
psql -Xq -d qa_recovery_restored -c 'ALTER TABLE nx_marketing.fixture DROP CONSTRAINT fixture_parent_fkey'
test "$(proof)" != "$expected"
echo 'Missing cross-schema foreign key: DETECTED'
psql -Xq -d qa_recovery_restored -c 'ALTER TABLE nx_marketing.fixture ADD CONSTRAINT fixture_parent_fkey FOREIGN KEY(parent) REFERENCES public.parent(id)'
test "$(proof)" = "$expected"
psql -Xq -d qa_recovery_restored -c 'ALTER TABLE nx_marketing.fixture DISABLE TRIGGER fixture_change'
test "$(proof)" != "$expected"
echo 'Disabled integrity trigger: DETECTED'
psql -Xq -d qa_recovery_restored -c 'ALTER TABLE nx_marketing.fixture ENABLE TRIGGER fixture_change'
test "$(proof)" = "$expected"
psql -Xq -d qa_recovery_restored -c "ALTER TYPE nx_marketing.job_state ADD VALUE 'other'"
test "$(proof)" != "$expected"
echo 'Changed enum: DETECTED'
