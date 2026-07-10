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
pgrep -f "ConnectIQ.app.*simulator" >/dev/null || { connectiq & sleep 8; }
monkeydo "bin/$APP-test.prg" "$DEVICE" -t | tee /tmp/azov-verify-$$.log
grep -q "PASSED" /tmp/azov-verify-$$.log || { echo "FAIL: unit tests" >&2; exit 2; }
echo "== verify green =="
exit 0
