// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Turns the bytes of one flood tile into zones: the zone's fields and its
// rings in the tile's own units. Nothing is projected here.

import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { FLOOD_LAYER, readFloodZone, type FloodZone } from '../map/flood';
import type { Ring } from '../parcels/planar';
import type { TileId } from '../parcels/tile-coords';

/** One polygon feature of a flood tile. */
export interface TileFloodZone {
  zone: FloodZone;
  /** Outer rings, holes and parts, flat, in tile units. Read by the even-odd rule. */
  rings: Ring[];
  /** The rings' bounding box in tile units. */
  bbox: [number, number, number, number];
}

export interface DecodedFloodTile {
  tile: TileId;
  /** Tile units across the tile. */
  extent: number;
  zones: TileFloodZone[];
}

/** Decodes the flood layer of a tile. Features that are not polygons are skipped. */
export function decodeFloodTile(bytes: Uint8Array, tile: TileId): DecodedFloodTile {
  const vt = new VectorTile(new PbfReader(bytes));
  const layer = vt.layers[FLOOD_LAYER];
  const out: DecodedFloodTile = { tile, extent: layer?.extent ?? 4096, zones: [] };
  if (!layer) return out;
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i);
    if (f.type !== 3) continue;
    const rings: Ring[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const line of f.loadGeometry()) {
      const flat: number[] = [];
      for (const p of line) {
        flat.push(p.x, p.y);
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      // The decoder repeats the first point at the end of a closed ring.
      const n = flat.length;
      if (n >= 4 && flat[0] === flat[n - 2] && flat[1] === flat[n - 1]) flat.length = n - 2;
      if (flat.length >= 6) rings.push(flat);
    }
    if (rings.length === 0) continue;
    out.zones.push({ zone: readFloodZone(f.properties as Record<string, unknown>), rings, bbox: [minX, minY, maxX, maxY] });
  }
  return out;
}
