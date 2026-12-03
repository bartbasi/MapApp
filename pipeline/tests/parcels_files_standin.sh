#!/usr/bin/env bash
# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
#
# The stand-in delivery test of the parcel file path, end to end, in WSL:
#
#     bash pipeline/tests/parcels_files_standin.sh
#
# 1. makes a stand-in county delivery from the Macon County cache (no request),
# 2. builds it with the file path into data/standin/il-macon-files/out/
#    (never data/build/), timed,
# 3. runs the file checks on it,
# 4. compares the join report, the archive and every output with what the
#    stand-in did, and with the real Macon County archive.
# Everything is under data/standin/, which git ignores.

set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/lib/common.sh"
require_tools python3 tippecanoe pmtiles

ROOT="$REPO_DIR/data/standin/il-macon-files"
OUT="$ROOT/out"
rm -rf "$OUT"
mkdir -p "$OUT"

python3 -I "$PIPELINE_DIR/tests/parcels_files_standin.py" make 2>&1 | tee "$OUT/make.log"

export PARCELS_CONFIG="$ROOT/config.json" OUT_DIR="$OUT"
start=$(date +%s)
/usr/bin/time -f "whole build: %e s, peak memory %M KB" \
  python3 -I "$PIPELINE_DIR/layers/parcels.py" il-macon 2>&1 | tee "$OUT/build.log"
log "== Build took $(( $(date +%s) - start )) s" 2>&1 | tee -a "$OUT/build.log"
mapdata validate-meta "$OUT/parcels.meta.json" "$OUT/parcels.pmtiles" 2>&1 | tee -a "$OUT/build.log"

python3 -I "$PIPELINE_DIR/checks/parcels_fields.py" il-macon --archive "$OUT/parcels.pmtiles" \
  --out "$OUT/check-fields.md" > /dev/null 2> "$OUT/check-fields.log" || true
python3 -I "$PIPELINE_DIR/checks/parcels_files_sample.py" il-macon --archive "$OUT/parcels.pmtiles" \
  --out "$OUT/check-sample.md" > /dev/null 2> "$OUT/check-sample.log" || true
tail -n 3 "$OUT/check-fields.md" "$OUT/check-sample.md"

# A wrong configuration: the parcel number and owner columns swapped. The
# build must stop, and its log and report are searched for names below.
python3 -I -c 'import json,sys; c=json.load(open(sys.argv[1])); l=c["il-macon"]["list"]; l["pin"],l["owner"]=l["owner"],l["pin"]; json.dump(c,open(sys.argv[2],"w"),indent=1)' \
  "$ROOT/config.json" "$OUT/config-swapped.json"
if PARCELS_CONFIG="$OUT/config-swapped.json" OUT_DIR="$OUT/swapped" \
   python3 -I "$PIPELINE_DIR/layers/parcels.py" il-macon > "$OUT/swapped.log" 2>&1; then
  log "FAIL: the build with swapped columns did not stop"; exit 1
fi
log "Swapped columns: the build stopped: $(tail -n 1 "$OUT/swapped.log")"

python3 -I "$PIPELINE_DIR/tests/parcels_files_standin.py" compare
