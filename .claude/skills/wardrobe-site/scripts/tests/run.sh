#!/bin/bash
# All site checks, in parallel (under two minutes). usage: run.sh /abs/path/to/wardrobe [outdir]
set -u
export WARDROBE=$(realpath "$1") OUT=${2:-$(mktemp -d)}; mkdir -p "$OUT"; OUT=$(realpath "$OUT"); here=$(dirname "$(realpath "$0")")
node "$here/fixtures.mjs" || exit 1
parts="filters upload pages mobile suits places weather"
for p in $parts; do timeout 110 node "$here/part.mjs" $p > "$OUT/log-$p.txt" 2>&1 || echo "FAIL $p stopped early" >> "$OUT/log-$p.txt" & done; wait
for p in $parts; do echo "== $p"; cat "$OUT/log-$p.txt"; done
echo "ok: $(cat "$OUT"/log-*.txt | grep -c '^ok')  failed: $(cat "$OUT"/log-*.txt | grep -c '^FAIL')  screenshots: $OUT"
! grep -q '^FAIL' "$OUT"/log-*.txt
