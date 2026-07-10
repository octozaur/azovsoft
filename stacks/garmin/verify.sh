#!/usr/bin/env bash
# Garmin stack verify: 0=green, 2=build/tests failed, 3=SDK/key absent (NOT-EARNED)
set -uo pipefail
PRODUCT="${1:?usage: verify.sh <productDir> [device] [key]}"
DEVICE="${2:-fenix847mm}"
KEY="${3:-$HOME/.garmin/developer_key.der}"
CFG="$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg"
if [ ! -f "$CFG" ] || [ ! -f "$KEY" ]; then echo "NOT-EARNED: SDK or developer key absent" >&2; exit 3; fi
export PATH="$PATH:$(cat "$CFG")/bin"
command -v monkeyc >/dev/null || { echo "NOT-EARNED: monkeyc not in SDK bin" >&2; exit 3; }
cd "$PRODUCT" || { echo "FAIL: product dir missing" >&2; exit 2; }
[ -f monkey.jungle ] || { echo "FAIL: monkey.jungle missing" >&2; exit 2; }
APP=$(basename "$PRODUCT")
mkdir -p bin
echo "== monkeyc-build ($DEVICE, strict) =="
monkeyc -d "$DEVICE" -f monkey.jungle -o "bin/$APP.prg" -y "$KEY" -w -l 3 || { echo "FAIL: build" >&2; exit 2; }
echo "== run-no-evil =="
monkeyc -d "$DEVICE" -f monkey.jungle -o "bin/$APP-test.prg" -y "$KEY" --unit-test || { echo "FAIL: test build" >&2; exit 2; }
if ! pgrep -f "ConnectIQ" >/dev/null; then
  command -v connectiq >/dev/null || { echo "NOT-EARNED: connectiq launcher not found" >&2; exit 3; }
  connectiq & sleep 8
fi
LOG="/tmp/azov-verify-$$.log"
set +o pipefail
monkeydo "bin/$APP-test.prg" "$DEVICE" -t | tee "$LOG"
MD_EXIT=${PIPESTATUS[0]}
set -o pipefail
# monkeydo's exit code is unreliable — returns 1 even on clean PASS (pilot lesson L-0002);
# the summary line below is the only authoritative signal.
[ "$MD_EXIT" -eq 0 ] || echo "note: monkeydo exited $MD_EXIT (ignored; summary is authoritative)" >&2
grep -qE '^PASSED \(' "$LOG" && ! grep -qE '^(FAILED|ERROR)' "$LOG" || { echo "FAIL: unit tests (summary not clean-PASSED)" >&2; rm -f "$LOG"; exit 2; }
rm -f "$LOG"
echo "== verify green =="
exit 0
