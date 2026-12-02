#!/bin/sh
# Grader simulation: copy the repo read-only, run main.ts twice as uid 65534
# (nobody) with cwd=/ and a writable MAKEFUN_OUTPUT_DIR, and compare the two
# dossier.json files byte for byte. Usage: sh tools/grader-sim.sh
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK=/tmp/bloom-grader-sim
rm -rf "$WORK"
mkdir -p "$WORK/repo" "$WORK/out1" "$WORK/out2"
chmod 0755 "$WORK"
cp -r "$ROOT/game" "$ROOT/screenshots" "$ROOT/main.ts" "$ROOT/vendor" "$ROOT/LICENSE" "$ROOT/README.md" "$WORK/repo/"
chmod 0777 "$WORK/out1" "$WORK/out2"
find "$WORK/repo" -type d -exec chmod 0555 {} +
find "$WORK/repo" -type f -exec chmod 0444 {} +
cd /
for n in 1 2; do
  setpriv --reuid=65534 --regid=65534 --clear-groups \
    env MAKEFUN_OUTPUT_DIR="$WORK/out$n" node "$WORK/repo/main.ts"
  echo "run $n exit=$?"
done
sha256sum "$WORK/out1/dossier.json" "$WORK/out2/dossier.json"
if cmp -s "$WORK/out1/dossier.json" "$WORK/out2/dossier.json"; then
  echo "GRADER-SIM PASS: dossier byte-identical across two runs"
else
  echo "GRADER-SIM FAIL: dossier differs between runs"
  exit 1
fi
ls "$WORK/out1" "$WORK/out1/game" | head -20
