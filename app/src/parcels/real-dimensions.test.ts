// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Optional check of the side lengths against the county's own outlines.
// Needs the Macon County parcel archive (data/build) and the county's
// downloaded pages (data/cache), which are built on the development machine
// and never committed (D25). Skipped when they are not there. It reads only
// the geometry and the parcel ID of the county's records, and prints parcel
// IDs and lengths only, never an owner name.
//
// For each side the app finds on the stored outline, the same stretch of the
// county's outline is found (the county points nearest the side's two ends)
// and measured on the ellipsoid. The two must agree within the stored
// outline's worst-case rounding, STORED_LENGTH_ERROR_M.

import { PMTiles, type RangeResponse, type Source } from 'pmtiles';
import { describe, expect, it } from 'vitest';
import { groundDistanceM, pathLengthM, polygonAreaM2, type LngLatPair } from '../geo/ground';
import { LocalFrame } from './local-frame';
import { STORED_LENGTH_ERROR_M, parcelDimensions } from './parcel-dimensions';
import { StoredParcelSource, type ParcelArchive } from './stored-parcel-source';

interface Fs {
  existsSync(p: URL): boolean;
  readFileSync(p: URL): Uint8Array;
  readFileSync(p: URL, encoding: 'utf8'): string;
  readdirSync(p: URL): string[];
}

const fs = (globalThis as { process?: { getBuiltinModule?(id: string): unknown } }).process?.getBuiltinModule?.('node:fs') as Fs | undefined;
const file = new URL('../../../data/build/il-macon/parcels.pmtiles', import.meta.url);
const pages = new URL('../../../data/cache/parcels/il-macon/', import.meta.url);
const present = !!fs && fs.existsSync(file) && fs.existsSync(pages);

function archive(): ParcelArchive {
  const bytes = new Uint8Array(fs!.readFileSync(file));
  const source: Source = {
    getKey: () => 'il-macon/parcels',
    getBytes: async (offset: number, length: number): Promise<RangeResponse> => ({ data: bytes.slice(offset, offset + length).buffer as ArrayBuffer }),
  };
  const pm = new PMTiles(source);
  return {
    id: 'il-macon/parcels',
    layer: 'parcels',
    county: 'il-macon',
    countyName: 'Macon County, Illinois',
    dataDate: '',
    minzoom: 13,
    maxzoom: 16,
    bounds: [-89.2179, 39.6526, -88.745, 40.0554],
    coverage: null,
    getTile: async (z, x, y) => (await pm.getZxy(z, x, y))?.data,
  };
}

/** Parcels of different shapes, by ID: a town lot, a farm field, a parcel in several parts with many points, one with a hole, and a lot with a curved line. */
const PARCELS = ['04-12-14-106-003', '08-06-22-200-003', '07-07-15-328-009', '07-07-31-400-005', '04-12-22-201-006'];

type Geometry = { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };

/** The county's geometry of each wanted parcel ID: nothing else is kept from the pages. */
function countyGeometries(wanted: readonly string[]): Map<string, Geometry> {
  const out = new Map<string, Geometry>();
  for (const name of fs!.readdirSync(pages)) {
    if (!name.startsWith('page-') || !name.endsWith('.geojson')) continue;
    const page = JSON.parse(fs!.readFileSync(new URL(name, pages), 'utf8')) as { features: { properties: Record<string, unknown>; geometry: Geometry | null }[] };
    for (const f of page.features) {
      const pid = f.properties['ParcelNumb'];
      if (typeof pid === 'string' && wanted.includes(pid) && f.geometry) out.set(pid, f.geometry);
    }
  }
  return out;
}

const polygonsOf = (g: Geometry): number[][][][] => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

/** The county's length along a ring between the vertices nearest two points, the shorter way round, with how far those vertices lie from the points. */
function countyStretch(rings: LngLatPair[][], a: LngLatPair, b: LngLatPair): { lengthM: number; offM: number } | null {
  let best: { lengthM: number; offM: number } | null = null;
  for (const ring of rings) {
    const n = ring.length;
    const nearest = (p: LngLatPair) => {
      let k = 0;
      let d = Infinity;
      ring.forEach((q, i) => {
        const e = groundDistanceM(p, q);
        if (e < d) [k, d] = [i, e];
      });
      return { k, d };
    };
    const ia = nearest(a);
    const ib = nearest(b);
    const off = Math.max(ia.d, ib.d);
    if (best && off >= best.offM) continue;
    const walk = (from: number, to: number) => {
      const pts: LngLatPair[] = [];
      for (let i = from; ; i = (i + 1) % n) {
        pts.push(ring[i]!);
        if (i === to) break;
      }
      return pathLengthM(pts);
    };
    best = { lengthM: Math.min(walk(ia.k, ib.k), walk(ib.k, ia.k)), offM: off };
  }
  return best;
}

describe.skipIf(!present)('side lengths against the county outline', () => {
  it('agree within the rounding of the stored outline on five parcels of different shapes', async () => {
    const src = new StoredParcelSource([archive()]);
    const county = countyGeometries(PARCELS);
    for (const pid of PARCELS) {
      const g = county.get(pid);
      expect(g, pid).toBeDefined();
      // Rings without the repeated last point.
      const rings: LngLatPair[][] = polygonsOf(g!).flatMap((poly) => poly.map((r) => r.slice(0, -1).map((c) => [c[0]!, c[1]!] as LngLatPair)));
      const first = rings[0]![0]!;
      // Start from a point a hair inside the first ring's first corner.
      const frame = new LocalFrame(first[0], first[1]);
      const ring0 = rings[0]!.map((p) => frame.toLocal(p[0], p[1]));
      const cx = ring0.reduce((s, p) => s + p[0], 0) / ring0.length;
      const cy = ring0.reduce((s, p) => s + p[1], 0) / ring0.length;
      const [lng, lat] = frame.toLngLat(cx * 0.001, cy * 0.001);
      const outline = await src.outline(pid, 'il-macon', { lng, lat }, { maxTiles: 49 });
      expect(outline, pid).not.toBeNull();
      const d = parcelDimensions(outline!);
      expect(d.complete, pid).toBe(true);
      let worst = 0;
      let worstOff = 0;
      for (const s of d.sides) {
        const c = countyStretch(rings, s.points[0]!, s.points[s.points.length - 1]!);
        expect(c, pid).not.toBeNull();
        worstOff = Math.max(worstOff, c!.offM);
        worst = Math.max(worst, Math.abs(c!.lengthM - s.lengthM));
      }
      const countyPerimeter = rings.reduce((sum, r) => sum + pathLengthM([...r, r[0]!]), 0);
      const countyArea = polygonsOf(g!).reduce((sum, poly) => sum + polygonAreaM2(poly.map((r) => r.map((c) => [c[0]!, c[1]!] as LngLatPair))), 0);
      console.log(
        `${pid}: ${d.sides.length} sides (${d.sides.filter((s) => s.about).length} about), ${d.parts} parts, ${d.holes} holes, ` +
          `largest side difference ${worst.toFixed(3)} m (${(worst / 0.3048).toFixed(2)} ft), ends matched within ${worstOff.toFixed(3)} m, ` +
          `perimeter ${d.perimeterM.toFixed(2)} m against ${countyPerimeter.toFixed(2)} m, area ${d.areaM2.toFixed(1)} against ${countyArea.toFixed(1)} sq m`,
      );
      expect(worstOff, pid).toBeLessThan(0.1);
      expect(worst, pid).toBeLessThan(STORED_LENGTH_ERROR_M);
    }
  }, 60_000);
});
