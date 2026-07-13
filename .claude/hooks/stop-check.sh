#!/usr/bin/env bash
#
# Stop hook: gate Claude's turn on a clean typecheck + lint.
#
# Wired in .claude/settings.json under "Stop". When Claude finishes a turn this
# runs `tsc --noEmit` and `eslint`; on any failure it exits 2, which feeds the
# error output back to Claude and blocks the stop so Claude fixes it before
# handing back. A clean run exits 0 and the turn ends normally.
#
# Loop guard: if we already blocked once this turn (stop_hook_active), we report
# but do NOT block again, so an error Claude can't resolve can't wedge the
# session in an infinite fix loop.

set -uo pipefail

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0

# Read the hook payload and note whether this is a re-entry after a prior block.
payload="$(cat)"
stop_active="$(printf '%s' "$payload" | jq -r '.stop_hook_active // false' 2>/dev/null)"

# Prefer the local binaries; fall back to npx if a bin is missing.
tsc_bin="./node_modules/.bin/tsc"; [ -x "$tsc_bin" ] || tsc_bin="npx tsc"
eslint_bin="./node_modules/.bin/eslint"; [ -x "$eslint_bin" ] || eslint_bin="npx eslint"

failures=""

if ! tsc_out="$($tsc_bin --noEmit 2>&1)"; then
  failures+=$'\n=== TypeScript (tsc --noEmit) ===\n'"$tsc_out"
fi

# eslint exits non-zero only on errors (warnings pass), matching `npm run lint`.
if ! eslint_out="$($eslint_bin . 2>&1)"; then
  failures+=$'\n=== ESLint ===\n'"$eslint_out"
fi

if [ -z "$failures" ]; then
  exit 0
fi

if [ "$stop_active" = "true" ]; then
  # Already blocked once this turn; surface the remaining issues but let the
  # turn end rather than looping forever.
  echo "Checks still failing after a fix attempt — leaving for manual review:$failures" >&2
  exit 0
fi

echo "Fix these before finishing (typecheck / lint must pass):$failures" >&2
exit 2
