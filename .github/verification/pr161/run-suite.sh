#!/usr/bin/env bash
# Every hosted job keeps the original test scope and starts with local fixture controls.
set -euo pipefail
suite="${1:?Choose the fixed guest, navigation or a17 suite}"
case "$suite" in guest|navigation|a17) ;; *) exit 2 ;; esac
: "${RUNNER_TEMP:?RUNNER_TEMP is required}"
: "${EXPECTED_SHA:?The exact production merge is required}"
: "${EXPECTED_TREE:?The exact production tree is required}"
export QA_APP_ROOT="$PWD"
export QA_TOOLS_ROOT="$RUNNER_TEMP/naksharix-public-browser-tools/node_modules"
export QA_PYTHON="$(command -v python3)"
if [ "$suite" = a17 ]; then export QA_PYTHON="$(command -v python)"; fi
export QA_OFFLINE_OUTPUT_FILE="$PWD/.qa-acceptance/offline-qualified-readiness-results.json"
export LIVE_OUTPUT_DIR="$PWD/.qa-acceptance/guest"
export QA_NAV_OUTPUT_DIR="$PWD/.qa-acceptance/navigation"
export QA_NAV_PHASE=all
export QA_MARIONETTE_PORT=2828
export QA_OUTPUT_DIR="$PWD/.qa-acceptance/a17"
test -s .qa-acceptance/production-source-gate.json
node .github/verification/pr161/runtime-provenance.cjs "$suite" | tee .qa-acceptance/runtime-provenance.log
case "$suite" in
  guest|navigation)
    HOME=/root node .github/verification/pr161/controls/offline-qualified-readiness.cjs | tee .qa-acceptance/offline-controls.log
    test -s "$QA_OFFLINE_OUTPUT_FILE"
    ;;
  a17)
    HOME=/root node .github/verification/pr161/a17.cjs --self-test --output-dir "$PWD/.qa-acceptance/a17-offline-dom" | tee .qa-acceptance/offline-dom-controls.log
    HOME=/root node .github/verification/pr161/a17-readiness-controls.cjs --output-dir "$PWD/.qa-acceptance/a17-offline-readiness" | tee .qa-acceptance/offline-readiness-controls.log
    test -s .qa-acceptance/a17-offline-dom/selftest-results.json
    test -s .qa-acceptance/a17-offline-readiness/selftest-results.json
    ;;
esac
node .github/verification/pr161/verify-offline-controls.cjs "$suite" | tee .qa-acceptance/offline-completeness.log
# The same guarded test entry points receive GO only after the fixture controls pass.
case "$suite" in
  guest)
    LIVE_GO=1 HOME=/root node .github/verification/pr161/guest.cjs | tee .qa-acceptance/acceptance.log
    test -s .qa-acceptance/guest/live-results.json
    ;;
  navigation)
    LIVE_GO=1 HOME=/root node .github/verification/pr161/navigation.mjs | tee .qa-acceptance/acceptance.log
    test -s .qa-acceptance/navigation/navigation-accessibility-results.json
    ;;
  a17)
    LIVE_GO=1 HOME=/root node .github/verification/pr161/a17.cjs --go-live --expected-sha "$EXPECTED_SHA" --expected-tree "$EXPECTED_TREE" --output-dir "$QA_OUTPUT_DIR" | tee .qa-acceptance/acceptance.log
    test -s .qa-acceptance/a17/a17-results.json
    ;;
esac
