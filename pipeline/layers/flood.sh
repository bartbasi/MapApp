#!/usr/bin/env bash
# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
#
# Layer 'flood': FEMA flood zones from the National Flood Hazard Layer, one
# county file per county from FEMA's Flood Map Service Center. The work is in
# flood.py.
#
# Usage: bash pipeline/layers/flood.sh <county-id>   (normally via build.sh)

set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/lib/common.sh"

require_tools python3 tippecanoe pmtiles
python3 -I "$PIPELINE_DIR/layers/flood.py" "$1"
