#!/usr/bin/env bash
# MapApp. Copyright 2026 Play, Inc.
# Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
#
# Layer 'addresses': street address ranges and street names for the app's
# offline address search, from the US Census Bureau's TIGER/Line Address
# Range-Feature shapefile. The work is in addresses.py; the name rule shared
# with the lookup check is lib/addrnorm.py.
#
# Usage: bash pipeline/layers/addresses.sh <county-id>   (normally via build.sh)

set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/lib/common.sh"

require_tools python3 tippecanoe pmtiles
python3 -I "$PIPELINE_DIR/layers/addresses.py" "$1"
