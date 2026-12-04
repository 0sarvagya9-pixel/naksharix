#!/usr/bin/env bash
# Hash the exact original stream, and privately hash each fixed record section.
# Only aggregate section hashes are written. No records or per-row hashes persist.
set -euo pipefail
umask 077
output=${1:?full manifest digest path required}
test ! -L "$output" && test ! -L "$output.sections"
directory=$(dirname -- "$output")
work=$(mktemp -d "$directory/.manifest-sections.XXXXXXXX")
classifier_pid=
cleanup() {
  local status=$?
  if [ -n "$classifier_pid" ]; then
    kill "$classifier_pid" 2>/dev/null || true
    wait "$classifier_pid" 2>/dev/null || true
  fi
  rm -rf -- "$work"
  exit "$status"
}
trap cleanup EXIT
mkfifo "$work/input"
(
  cd -- "$work"
  awk '
    BEGIN {
      split("schema relation column index constraint trigger routine enum policy sequence view row", names, " ")
      for (i in names) allowed[names[i]]=1
    }
    {
      if ($0 !~ /^\["/) { invalid=1; exit 2 }
      section=$0
      sub(/^\["/, "", section)
      sub(/".*$/, "", section)
      if (!(section in allowed)) { invalid=1; exit 2 }
      # section is a fixed allowlisted identifier; command/path contain no input values.
      command="sha256sum > " section ".sha256"
      print $0 | command
      commands[command]=1
    }
    END {
      for (command in commands) if (close(command) != 0) invalid=1
      if (invalid) { print "Invalid recovery manifest section stream." > "/dev/stderr"; exit 2 }
    }
  ' < input
) &
classifier_pid=$!
# tee leaves the full-stream bytes untouched, including their original ordering.
tee "$work/input" | sha256sum | cut -d' ' -f1 > "$output"
wait "$classifier_pid"
classifier_pid=
empty=$(printf '' | sha256sum | cut -d' ' -f1)
sections=(schema relation column index constraint trigger routine enum policy sequence view row)
for section in "${sections[@]}"; do
  digest=$empty
  if [ -f "$work/$section.sha256" ]; then
    digest=$(cut -d' ' -f1 "$work/$section.sha256")
  fi
  [[ "$digest" =~ ^[0-9a-f]{64}$ ]]
  printf '%s\t%s\n' "$section" "$digest"
done > "$output.sections"
