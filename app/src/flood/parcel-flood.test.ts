// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The whole-parcel flood check on drawn shapes, in local meters: zones that
// cross, cover, touch, graze or miss a parcel, gaps in FEMA's map, seams
// between pieces of one zone, and a piece that answers only for its tile.

import { describe, expect, it } from 'vitest';
import type { FloodClass } from '../map/flood';
import type { Box } from '../parcels/planar';
import { MARGIN_M, analyseParcelFlood, groupExtent, parcelVerdict, type FloodPiece, type ParcelShape } from './parcel-flood';

/** A rectangle ring, counterclockwise. */
function rect(w: number, s: number, e: number, n: number): number[] {
  return [w, s, e, s, e, n, w, n];
}

/** A rectangular parcel: its area and its four lines. */
function parcel(w: number, s: number, e: number, n: number): ParcelShape {
  return { polygons: [[rect(w, s, e, n)]], lines: [[w, s, e, s, e, n, w, n, w, s]] };
}

/** One tile square around everything, as in a single zoom 15 tile. */
const TILE: Box = [-500, -500, 500, 500];

function piece(cls: FloodClass, w: number, s: number, e: number, n: number, square: Box = TILE): FloodPiece {
  return { cls, rings: [rect(w, s, e, n)], square, bbox: [w, s, e, n] };
}

/** Minimal risk everywhere in the tile, so the map covers the parcel. */
const background = piece('minimal', -500, -500, 500, 500);

/** A 30 by 40 m lot from (0, 0) to (30, 40). */
const lot = parcel(0, 0, 30, 40);

function verdict(p: ParcelShape, pieces: FloodPiece[]) {
  return parcelVerdict(analyseParcelFlood(p, pieces));
}

describe('whole-parcel flood check', () => {
  it('a high-risk zone crossing the lot well past its line is "part"', () => {
    // The zone covers the lot's east 12 m.
    const a = analyseParcelFlood(lot, [background, piece('high', 18, -100, 200, 200)]);
    expect(a.high.depthM).toBeGreaterThan(MARGIN_M);
    expect(parcelVerdict(a)).toEqual({ kind: 'high', extent: 'part' });
  });

  it('a zone over the whole lot is "all"', () => {
    expect(verdict(lot, [background, piece('high', -100, -100, 200, 200)])).toEqual({ kind: 'high', extent: 'all' });
  });

  it('a zone wholly inside the lot, away from its lines, is "part"', () => {
    expect(verdict(lot, [background, piece('high', 10, 10, 20, 30)])).toEqual({ kind: 'high', extent: 'part' });
  });

  it('a zone well outside the lot is "clear"', () => {
    const a = analyseParcelFlood(lot, [background, piece('high', 40, -100, 200, 200)]);
    expect(a.high.depthM).toBe(0);
    expect(parcelVerdict(a)).toEqual({ kind: 'clear', moderate: null });
  });

  it('a zone that only grazes the lot, less than the margin inside its line, is "near", not "part"', () => {
    // 1 m inside the east line along its whole length.
    const a = analyseParcelFlood(lot, [background, piece('high', 29, -100, 200, 200)]);
    expect(a.high.depthM).toBeGreaterThan(0);
    expect(a.high.depthM).toBeLessThan(MARGIN_M);
    expect(groupExtent(a.high, a)).toBe('near');
    expect(parcelVerdict(a)).toEqual({ kind: 'near-high' });
  });

  it('a zone that stops just short of the line is "near", not "clear"', () => {
    const a = analyseParcelFlood(lot, [background, piece('high', 31.5, -100, 200, 200)]);
    expect(a.high.depthM).toBe(0);
    expect(a.high.nearM).toBeCloseTo(1.5, 1);
    expect(parcelVerdict(a)).toEqual({ kind: 'near-high' });
  });

  it('a zone that touches the lot only at a corner is "near"', () => {
    expect(verdict(lot, [background, piece('high', 30, 40, 200, 200)])).toEqual({ kind: 'near-high' });
  });

  it('the margin is a judgement that can be changed', () => {
    const pieces = [background, piece('high', 26, -100, 200, 200)];
    expect(parcelVerdict(analyseParcelFlood(lot, pieces))).toEqual({ kind: 'high', extent: 'part' });
    expect(parcelVerdict(analyseParcelFlood(lot, pieces, { marginM: 5 }))).toEqual({ kind: 'near-high' });
  });

  it('a narrow strip of zone crossing the whole lot is "part": it stays in the lot however the maps shift', () => {
    // A 4 m wide drainage strip across the middle.
    expect(verdict(lot, [background, piece('high', -100, 18, 200, 22)])).toEqual({ kind: 'high', extent: 'part' });
  });

  it('a floodway reaching into the lot is named, and "all" of the high-risk zone is told apart', () => {
    expect(verdict(lot, [background, piece('high', -100, -100, 200, 200), piece('floodway', 20, -100, 200, 200)])).toEqual({ kind: 'floodway', extent: 'part', highAll: true });
    expect(verdict(lot, [background, piece('high', 10, -100, 20, 200), piece('floodway', 20, -100, 200, 200)])).toEqual({ kind: 'floodway', extent: 'part', highAll: false });
    expect(verdict(lot, [piece('floodway', -100, -100, 200, 200)])).toEqual({ kind: 'floodway', extent: 'all', highAll: true });
  });

  it('a lot in two pieces of one zone, cut at a panel line through its middle, is "all"', () => {
    expect(verdict(lot, [piece('high', -100, -100, 15, 200), piece('high', 15, -100, 200, 200)])).toEqual({ kind: 'high', extent: 'all' });
  });

  it('a moderate-risk zone is said beside "no high-risk zone"', () => {
    expect(verdict(lot, [background, piece('moderate', 15, -100, 200, 200)])).toEqual({ kind: 'clear', moderate: 'part' });
    expect(verdict(lot, [piece('moderate', -100, -100, 200, 200)])).toEqual({ kind: 'clear', moderate: 'all' });
  });

  it('with no FEMA map at all the lot is "unmapped", never "clear"', () => {
    expect(verdict(lot, [])).toEqual({ kind: 'unmapped', extent: 'all' });
  });

  it('with FEMA map over only part of the lot it says so', () => {
    // Map stops at x = 15, as at Shelby County's line.
    expect(verdict(lot, [piece('minimal', -100, -100, 15, 200)])).toEqual({ kind: 'unmapped', extent: 'part' });
  });

  it('zone D counts as not determined, not as clear', () => {
    expect(verdict(lot, [piece('undetermined', -100, -100, 200, 200)])).toEqual({ kind: 'unmapped', extent: 'all' });
  });

  it('a hairline gap between two pieces of FEMA map is not a gap in the map', () => {
    // 0.08 m between two minimal pieces, under the pipeline's 0.1 m sliver rule.
    const a = analyseParcelFlood(lot, [piece('minimal', -100, -100, 15, 200), piece('minimal', 15.08, -100, 200, 200)]);
    expect(a.deepUnmapped).toBe(0);
    expect(parcelVerdict(a)).toEqual({ kind: 'clear', moderate: null });
  });

  it('a piece answers only for its own tile square: its buffer copy beyond the square is ignored', () => {
    // A high-risk piece whose ring reaches over the lot, but whose tile square ends at x = -5.
    const buffered = piece('high', -100, -100, 200, 200, [-500, -500, -5, 500]);
    const neighbour = piece('minimal', -5, -500, 500, 500, [-5, -500, 500, 500]);
    const own = piece('minimal', -500, -500, -5, 500, [-500, -500, -5, 500]);
    const a = analyseParcelFlood(lot, [own, buffered, neighbour]);
    // The zone's edge nearest the lot is the square's edge, 5 m off: no part of the lot.
    expect(a.high.depthM).toBe(0);
    expect(parcelVerdict(a)).toEqual({ kind: 'clear', moderate: null });
  });

  it('a lot narrower than twice the margin, wholly inside a zone, is still "part" by the zone side test', () => {
    const strip = parcel(0, 0, 4, 60);
    const a = analyseParcelFlood(strip, [piece('high', -100, -100, 200, 200)]);
    expect(a.deepPoints).toBe(0);
    expect(a.high.deepInZone).toBe(true);
    expect(parcelVerdict(a)).toEqual({ kind: 'high', extent: 'part' });
  });

  it('a lot with a hole: the zone in the hole only is not in the lot', () => {
    // A 100 m square lot with a 40 m square hole in the middle, holding the zone.
    const ring = rect(0, 0, 100, 100);
    const hole = rect(30, 30, 70, 70);
    const holed: ParcelShape = { polygons: [[ring, hole]], lines: [[0, 0, 100, 0, 100, 100, 0, 100, 0, 0], [30, 30, 70, 30, 70, 70, 30, 70, 30, 30]] };
    expect(verdict(holed, [background, piece('high', 35, 35, 65, 65)])).toEqual({ kind: 'clear', moderate: null });
    expect(verdict(holed, [background, piece('high', 20, 35, 65, 65)])).toEqual({ kind: 'high', extent: 'part' });
  });

  it('a large farm stays under the grid point limit', () => {
    const farm = parcel(0, 0, 2000, 1500);
    const big: Box = [-5000, -5000, 5000, 5000];
    const a = analyseParcelFlood(farm, [piece('minimal', -5000, -5000, 5000, 5000, big), piece('high', 900, -10, 960, 1510, big)]);
    expect(a.points).toBeLessThanOrEqual(20000 * 1.05);
    expect(a.gridSpacingM).toBeGreaterThan(10);
    expect(parcelVerdict(a)).toEqual({ kind: 'high', extent: 'part' });
  });
});
