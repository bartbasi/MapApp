// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Reads the installed flood zone archives straight from their files,
// whatever the map is showing: the zone at a tapped point, and the zones
// around a tapped parcel for the whole-parcel check (parcel-flood.ts).
//
// Only the zoom 15 tiles are read: the top zoom of the archives, with every
// zone at full detail (within 0.16 m of FEMA's lines, pipeline/README.md).
// A point is answered by the tile that holds it, never by a neighbour's
// buffer copy.

import type { MultiLineString, MultiPolygon } from 'geojson';
import { FLOOD_LAYER, floodClassRank, type FloodZone } from '../map/flood';
import { boundsOverlap, tileBounds, type Bounds } from '../map/tile-math';
import type { TileArchive } from '../map/tile-resolver';
import { LocalFrame } from '../parcels/local-frame';
import { LruCache } from '../parcels/lru-cache';
import { decompressTile } from '../parcels/parcel-tile';
import { insideRings, type Box, type Ring } from '../parcels/planar';
import { lngLatToTileUnits, tileAt, tileKey, tileUnitsToLngLat, type TileId } from '../parcels/tile-coords';
import { decodeFloodTile, type DecodedFloodTile } from './flood-tile';
import { MARGIN_M, analyseParcelFlood, parcelVerdict, type FloodPiece, type ParcelFloodAnalysis, type ParcelFloodVerdict, type ParcelShape } from './parcel-flood';

/** The zoom read: the archives' top zoom (pipeline/README.md). */
export const FLOOD_ZOOM = 15;

/** The most zoom 15 tiles read for one parcel, about 4.7 km square here. A parcel outline is read up to about 3.3 km square. */
export const MAX_PARCEL_TILES = 36;

/** How far past an archive's bounds (the county outline's box) its tiles still reach, in degrees: about one zoom 10 tile. */
const BOUNDS_MARGIN_DEG = 0.35;

export interface LngLat {
  lng: number;
  lat: number;
}

/** What the flood map says at a point. */
export type FloodAtPoint =
  /** The zone at the point. Where pieces of two zones meet, the stronger is given. */
  | { kind: 'zone'; zone: FloodZone; county: string }
  /** The flood tiles here hold no zone: FEMA has no digital flood map for this place. */
  | { kind: 'no-map' }
  /** No installed flood archive has a tile here. */
  | { kind: 'not-installed' }
  /** A tile could not be read. */
  | { kind: 'read-error' };

/** The whole-parcel check: the finding, and the numbers behind it for checks. */
export type ParcelFloodCheck =
  | { kind: 'done'; verdict: ParcelFloodVerdict; analysis: ParcelFloodAnalysis }
  /** The parcel's outline was not read whole, or it reaches past the tiles the check reads. */
  | { kind: 'too-large' }
  | { kind: 'read-error' };

interface ArchiveTile {
  archive: TileArchive;
  tile: DecodedFloodTile;
}

function inTile(t: DecodedFloodTile, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x <= t.extent && y <= t.extent;
}

export class StoredFloodSource {
  private readonly archives: readonly TileArchive[];
  private readonly cache: LruCache<string, Promise<DecodedFloodTile | null>>;

  constructor(archives: readonly TileArchive[], options: { cacheTiles?: number } = {}) {
    this.archives = archives.filter((a) => a.layer === FLOOD_LAYER && FLOOD_ZOOM >= a.minzoom && FLOOD_ZOOM <= a.maxzoom);
    this.cache = new LruCache(options.cacheTiles ?? 40);
  }

  get empty(): boolean {
    return this.archives.length === 0;
  }

  private archivesFor(t: TileId): TileArchive[] {
    const tb = tileBounds(t.z, t.x, t.y);
    const m = BOUNDS_MARGIN_DEG;
    return this.archives.filter((a) => boundsOverlap([a.bounds[0] - m, a.bounds[1] - m, a.bounds[2] + m, a.bounds[3] + m] as Bounds, tb));
  }

  private readTile(a: TileArchive, t: TileId): Promise<DecodedFloodTile | null> {
    const key = `${a.id}|${tileKey(t)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const p = (async () => {
      const data = await a.getTile(t.z, t.x, t.y);
      if (!data || data.byteLength === 0) return null;
      return decodeFloodTile(await decompressTile(data), t);
    })();
    this.cache.set(key, p);
    p.catch(() => {
      if (this.cache.peek(key) === p) this.cache.delete(key);
    });
    return p;
  }

  /** Every archive's copy of a tile. Throws if a read fails. */
  private async readAll(t: TileId): Promise<ArchiveTile[]> {
    const list = this.archivesFor(t);
    const got = await Promise.all(list.map((a) => this.readTile(a, t)));
    const out: ArchiveTile[] = [];
    got.forEach((tile, i) => {
      if (tile) out.push({ archive: list[i]!, tile });
    });
    return out;
  }

  /** The flood zone at a point. */
  async zoneAt(at: LngLat): Promise<FloodAtPoint> {
    if (!Number.isFinite(at.lng) || !Number.isFinite(at.lat) || Math.abs(at.lat) > 85) return { kind: 'not-installed' };
    const t = tileAt(at.lng, at.lat, FLOOD_ZOOM);
    let tiles: ArchiveTile[];
    try {
      tiles = await this.readAll(t);
    } catch (e) {
      console.warn('a flood tile could not be read:', e);
      return { kind: 'read-error' };
    }
    if (tiles.length === 0) return { kind: 'not-installed' };
    let best: { zone: FloodZone; county: string } | null = null;
    for (const { archive, tile } of tiles) {
      const [x, y] = lngLatToTileUnits(t, tile.extent, at.lng, at.lat);
      if (!inTile(tile, x, y)) continue;
      for (const z of tile.zones) {
        if (x < z.bbox[0] || x > z.bbox[2] || y < z.bbox[1] || y > z.bbox[3]) continue;
        if (!insideRings(z.rings, x, y)) continue;
        if (!best || floodClassRank(z.zone.cls) < floodClassRank(best.zone.cls)) best = { zone: z.zone, county: archive.county };
      }
    }
    return best ? { kind: 'zone', ...best } : { kind: 'no-map' };
  }

  /**
   * The whole-parcel check for a parcel's outline (parcels/parcel-outline.ts):
   * its fill pieces and its property lines, in longitude and latitude.
   */
  async checkParcel(outline: { fill: MultiPolygon; lines: MultiLineString; complete: boolean }): Promise<ParcelFloodCheck> {
    if (!outline.complete) return { kind: 'too-large' };
    const first = outline.fill.coordinates[0]?.[0]?.[0];
    if (!first) return { kind: 'too-large' };
    const frame = new LocalFrame(first[0]!, first[1]!);
    const shape: ParcelShape = {
      polygons: outline.fill.coordinates.map((poly) => poly.map((ring) => ring.slice(0, -1).flatMap((p) => frame.toLocal(p[0]!, p[1]!)))),
      lines: outline.lines.coordinates.map((line) => line.flatMap((p) => frame.toLocal(p[0]!, p[1]!))),
    };
    // The parcel's box, grown by the margin and a little more, in degrees.
    let w = Infinity;
    let s = Infinity;
    let e = -Infinity;
    let n = -Infinity;
    for (const poly of outline.fill.coordinates) {
      for (const ring of poly) {
        for (const p of ring) {
          w = Math.min(w, p[0]!);
          e = Math.max(e, p[0]!);
          s = Math.min(s, p[1]!);
          n = Math.max(n, p[1]!);
        }
      }
    }
    const grow = MARGIN_M + 2;
    const [gw, gs] = frame.toLngLat(frame.toLocal(w, s)[0] - grow, frame.toLocal(w, s)[1] - grow);
    const [ge, gn] = frame.toLngLat(frame.toLocal(e, n)[0] + grow, frame.toLocal(e, n)[1] + grow);
    const nw = tileAt(gw, gn, FLOOD_ZOOM);
    const se = tileAt(ge, gs, FLOOD_ZOOM);
    if ((se.x - nw.x + 1) * (se.y - nw.y + 1) > MAX_PARCEL_TILES) return { kind: 'too-large' };

    const pieces: FloodPiece[] = [];
    try {
      for (let x = nw.x; x <= se.x; x++) {
        for (let y = nw.y; y <= se.y; y++) {
          const t: TileId = { z: FLOOD_ZOOM, x, y };
          for (const { tile } of await this.readAll(t)) pieces.push(...this.piecesOf(tile, frame, [gw, gs, ge, gn]));
        }
      }
    } catch (err) {
      console.warn('a flood tile could not be read:', err);
      return { kind: 'read-error' };
    }
    const analysis = analyseParcelFlood(shape, pieces);
    return { kind: 'done', verdict: parcelVerdict(analysis), analysis };
  }

  /** A tile's zones that reach a box (degrees), in local meters, each with the tile's square. */
  private piecesOf(tile: DecodedFloodTile, frame: LocalFrame, box: Bounds): FloodPiece[] {
    const e = tile.extent;
    const t = tile.tile;
    const [bx0, by0] = lngLatToTileUnits(t, e, box[0], box[3]);
    const [bx1, by1] = lngLatToTileUnits(t, e, box[2], box[1]);
    const [west, north] = frame.toLocal(...tileUnitsToLngLat(t, e, 0, 0));
    const [east, south] = frame.toLocal(...tileUnitsToLngLat(t, e, e, e));
    const square: Box = [west, south, east, north];
    const out: FloodPiece[] = [];
    for (const z of tile.zones) {
      if (z.bbox[2] < bx0 || z.bbox[0] > bx1 || z.bbox[3] < by0 || z.bbox[1] > by1) continue;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      const rings: Ring[] = z.rings.map((r) => {
        const local: number[] = [];
        for (let i = 0; i < r.length; i += 2) {
          const [x, y] = frame.toLocal(...tileUnitsToLngLat(t, e, r[i]!, r[i + 1]!));
          local.push(x, y);
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        return local;
      });
      out.push({ cls: z.zone.cls, rings, square, bbox: [minX, minY, maxX, maxY] });
    }
    return out;
  }
}
