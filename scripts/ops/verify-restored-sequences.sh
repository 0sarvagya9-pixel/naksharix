#!/usr/bin/env bash
# This helper is used only in the disposable restore container. Each invocation
# receives the same decrypted archive on stdin; no plaintext archive is saved.
set -euo pipefail
umask 077
phase=${1:?phase required}
proof_dir=${2:?private proof directory required}
script_dir=$(cd -- "$(dirname -- "$0")" && pwd)
seq_list=$proof_dir/restore-sequences.list
case "$phase" in
  index)
    # pg_restore --list stops after the TOC. Drain the pipe so age also verifies
    # the final ciphertext block and a legitimate early close cannot hide errors.
    { pg_restore --list && cat >/dev/null; } |
      awk '$4 == "SEQUENCE" && $5 == "SET" {print}' >"$seq_list"
    ;;
  compare)
    sequence_count=$(psql -XqAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='S' AND left(n.nspname,3)<>'pg_' AND n.nspname<>'information_schema'")
    test "$(wc -l < "$seq_list")" -eq "$sequence_count"
    seq_state() {
      psql -XqAt -v ON_ERROR_STOP=1 -f "$script_dir/recovery-sequences.sql" | sha256sum
    }
    before=$(seq_state)
    if (( sequence_count > 0 )); then
      pg_restore --exit-on-error --data-only --no-owner --no-privileges \
        --use-list="$seq_list" --dbname="$PGDATABASE"
    fi
    cat >/dev/null
    test "$before" = "$(seq_state)"
    ;;
  *) exit 2 ;;
esac
