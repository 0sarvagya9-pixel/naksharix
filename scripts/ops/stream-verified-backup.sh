#!/usr/bin/env bash
# Run by the encrypted backup workflow. stdout must contain only the pg_dump stream.
set -euo pipefail
umask 077
proof_dir=${1:?receipt directory required}
script_dir=$(cd -- "$(dirname -- "$0")" && pwd)
psql_args=(-X -qAt -v ON_ERROR_STOP=1 --dbname="$BACKUP_DATABASE_URL")
test "$(psql "${psql_args[@]}" -c 'SHOW transaction_read_only')" = on
# Keep this session open until both reads are done. Both clients see the same rows.
coproc source_reader { psql "${psql_args[@]}"; }
snapshot_pid=$source_reader_PID
trap 'kill "$snapshot_pid" 2>/dev/null || true' EXIT
printf 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SELECT pg_export_snapshot();\n' >&"${source_reader[1]}"
IFS= read -r snapshot <&"${source_reader[0]}"
[[ "$snapshot" =~ ^[0-9A-Fa-f]+-[0-9A-Fa-f]+-[0-9]+$ ]]
psql "${psql_args[@]}" -v source_snapshot="$snapshot" -f "$script_dir/recovery-manifest.sql" |
  bash "$script_dir/fingerprint-recovery-manifest.sh" "$proof_dir/source.sha256"
pg_dump --dbname="$BACKUP_DATABASE_URL" --format=custom --no-owner --no-privileges --snapshot="$snapshot"
printf 'ROLLBACK;\n\\q\n' >&"${source_reader[1]}"
wait "$snapshot_pid"
trap - EXIT
