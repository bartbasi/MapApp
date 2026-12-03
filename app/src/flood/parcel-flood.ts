// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Whether any part of a parcel lies in a flood zone, from the parcel's whole
// outline and the flood zones of the zoom 15 tiles around it. Pure geometry
// in a flat frame in meters (parcels/local-frame.ts); flood-source.ts reads
// the tiles and calls this.
//
// THE QUESTION, AND THE MARGIN
//
// The flood lines and the property lines come from two maps that do not sit
// exactly on each other. FEMA's lines are stored in NAD83 and the parcel
// lines in the GPS frame, about 1.3 m apart here (pipeline/README.md, D29);
// the county's lines are drawn for tax assessment (D28 allows 3 m for them);
// and neither is a survey. So a zone that overlaps a parcel by a sliver
// along its line may not overlap it on the ground at all, and a zone that
// stops just short of the line may in fact cross it. MARGIN_M is that
// doubt. "Part of the parcel is in the zone" is said only when it stays
// true whichever way the two maps are moved against each other by up to the
// margin. That holds when either
//   (a) the zone reaches at least MARGIN_M inside the parcel's lines: some
//       point of the parcel at least MARGIN_M from every one of its lines
//       lies in the zone; or
//   (b) the parcel reaches at least MARGIN_M inside the zone: some point of
//       the parcel at least MARGIN_M from every edge of the zone lies in it.
// "No part is in the zone" is said only when the zone does not come within
// MARGIN_M of the parcel at all. Anything between is "near": the zone comes
// within the margin, and the maps cannot say more.
//
// HOW IT IS WORKED OUT
//
// - Zone edges are walked in steps of at most EDGE_STEP_M. Each step point
//   gives its distance to the parcel's lines and whether it is inside the
//   parcel. The deepest edge point inside the parcel and the nearest edge
//   point to its lines are kept. A zone that crosses the parcel's lines
//   always has edge points inside the parcel, so (a) is found this way to
//   within half a step.
// - A grid of points over the parcel, at most MAX_GRID_POINTS of them,
//   finds a zone that covers the parcel's middle with no edge inside it, and
//   says whether every point well inside the parcel is in the zone ("all").
//   Rows are tested by scanline, so a large farm costs no more than a lot.
// - Edges are cut to the tile square their piece answers for, which drops
//   the clip edges a tile adds in its buffer. Seams between pieces of one
//   zone (FEMA's zones are cut at every map panel line) count as edges.
//   Points on a seam are in the zone, so for (a) and for "near" that is
//   right; for (b) a seam can only make the answer more cautious.
//
// BLIND SPOTS
//
// - A zone inside the parcel is always found through its edges, however
//   small. A gap in FEMA's map is found only by the grid, so "FEMA's map
//   does not cover all of this parcel" can miss a gap smaller than the grid
//   spacing (0.5 m on a lot, about 3 m on a 40 acre field, up to about 25 m
//   on a 3 km farm), and a gap within GAP_TOLERANCE_M of mapped ground is
//   not counted.
// - "All of this parcel" is judged on the grid: a pocket outside the zone,
//   smaller than the spacing, can be missed.
// - A parcel narrower than twice the margin has no point that far inside its
//   lines; then only (b) can say it is in a zone.
// - Depths and distances are good to half an edge step (0.25 m), on top of
//   how exact the stored lines are (0.16 m for flood tiles at zoom 15, 0.08 m
//   for parcel tiles at zoom 16). Both are small beside the margin.

import { DETERMINED_CLASSES, type FloodClass } from '../map/flood';
import { clipSegment, type Box, type Ring } from '../parcels/planar';

/**
 * The doubt between the two maps, in meters (see the top of this file): the
 * 1.3 m between their frames, the county's tax map lines and FEMA's lines,
 * which are not survey lines. A judgement, like the 3 m in D28. Raising it
 * makes the app say "near" more often and "part" or "no part" less often.
 */
export const MARGIN_M = 3;

/** The longest step along a zone edge, in meters. */
export const EDGE_STEP_M = 0.5;

/** The most grid points over one parcel. */
export const MAX_GRID_POINTS = 20000;

/** The finest grid spacing, in meters. */
export const MIN_GRID_SPACING_M = 0.5;

/** A point this close to a zone where FEMA's map says what the risk is counts as mapped (see the gap check below). */
export const GAP_TOLERANCE_M = 1;

/** One zone piece from one tile, in local meters. */
export interface FloodPiece {
  cls: FloodClass;
  /** The piece's rings, read by the even-odd rule. */
  rings: Ring[];
  /** The tile square the piece answers for: west, south, east, north. */
  square: Box;
  /** The rings' bounding box. */
  bbox: Box;
}

/** A parcel in local meters. */
export interface ParcelShape {
  /** The parcel's area as polygons, each a list of rings read by the even-odd rule. A point in any polygon is in the parcel. */
  polygons: Ring[][];
  /** The parcel's property lines as polylines [x0, y0, x1, y1, ...], without tile clip edges. */
  lines: number[][];
}

/** How one group of zones meets the parcel. */
export interface GroupReach {
  /** The farthest a point of the parcel in the group lies from the parcel's lines, in meters; 0 when no point is in it. */
  depthM: number;
  /** The nearest a zone edge comes to the parcel's lines, in meters; Infinity when none comes within reach. */
  nearM: number;
  /** Test (b) above: some point of the parcel lies at least the margin inside the group's zones. */
  deepInZone: boolean;
  /** How many of the grid points at least the margin inside the parcel lie in the group. */
  deepPointsIn: number;
}

export interface ParcelFloodAnalysis {
  /** Floodway and high risk together: FEMA's special flood hazard area. */
  high: GroupReach;
  floodway: GroupReach;
  moderate: GroupReach;
  /** Grid points at least the margin inside the parcel's lines. */
  deepPoints: number;
  /** Of those, the ones in no zone where FEMA's map says what the risk is (no map, zone D, land left out). */
  deepUnmapped: number;
  /** Grid points in the parcel, at any depth. */
  points: number;
  /** Of those, the ones in no determined zone. */
  unmappedPoints: number;
  gridSpacingM: number;
  marginM: number;
}

type Group = 'high' | 'floodway' | 'moderate';
const GROUPS: readonly Group[] = ['high', 'floodway', 'moderate'];

function groupsOf(cls: FloodClass): Group[] {
  if (cls === 'floodway') return ['high', 'floodway'];
  if (cls === 'high') return ['high'];
  if (cls === 'moderate') return ['moderate'];
  return [];
}

const determined = new Set<FloodClass>(DETERMINED_CLASSES);

/** Sorted x of the crossings of rings with the line y = const (even-odd pairs). */
function rowCrossings(rings: readonly Ring[], y: number, out: number[]): void {
  for (const r of rings) {
    const n = r.length >> 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const yi = r[2 * i + 1]!;
      const yj = r[2 * j + 1]!;
      if (yi > y !== yj > y) {
        const xi = r[2 * i]!;
        const xj = r[2 * j]!;
        out.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
      }
    }
  }
}

/** The x intervals inside some rings along y = const, as pairs [a0, b0, a1, b1, ...]. */
function rowIntervals(rings: readonly Ring[], y: number): number[] {
  const xs: number[] = [];
  rowCrossings(rings, y, xs);
  xs.sort((a, b) => a - b);
  if (xs.length % 2 === 1) xs.pop();
  return xs;
}

function inIntervals(iv: readonly number[], x: number): boolean {
  for (let k = 0; k < iv.length; k += 2) if (x >= iv[k]! && x <= iv[k + 1]!) return true;
  return false;
}

function insideEvenOdd(rings: readonly Ring[], px: number, py: number): boolean {
  let inside = false;
  for (const r of rings) {
    const n = r.length >> 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = r[2 * i]!;
      const yi = r[2 * i + 1]!;
      const xj = r[2 * j]!;
      const yj = r[2 * j + 1]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

function ringsBox(rings: readonly Ring[]): Box {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const r of rings) {
    for (let i = 0; i < r.length; i += 2) {
      const x = r[i]!;
      const y = r[i + 1]!;
      if (x < w) w = x;
      if (x > e) e = x;
      if (y < s) s = y;
      if (y > n) n = y;
    }
  }
  return [w, s, e, n];
}

function boxesMeet(a: Box, b: Box, pad = 0): boolean {
  return a[0] - pad <= b[2] && b[0] - pad <= a[2] && a[1] - pad <= b[3] && b[1] - pad <= a[3];
}

/** Flat segment list [ax, ay, bx, by, ...] with a bounding box per segment, for distance queries. */
class Segments {
  readonly s: number[] = [];

  add(ax: number, ay: number, bx: number, by: number): void {
    this.s.push(ax, ay, bx, by);
  }

  /** The distance from a point to the nearest segment, or Infinity with none. Stops early once under `floor`. */
  distance(px: number, py: number, floor = 0): number {
    const s = this.s;
    let best2 = Infinity;
    const floor2 = floor * floor;
    for (let k = 0; k < s.length; k += 4) {
      const ax = s[k]!;
      const ay = s[k + 1]!;
      const dx = s[k + 2]! - ax;
      const dy = s[k + 3]! - ay;
      const len2 = dx * dx + dy * dy;
      let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax + dx * t - px;
      const ey = ay + dy * t - py;
      const d2 = ex * ex + ey * ey;
      if (d2 < best2) {
        best2 = d2;
        if (best2 <= floor2) break;
      }
    }
    return Math.sqrt(best2);
  }
}

function emptyReach(): GroupReach {
  return { depthM: 0, nearM: Infinity, deepInZone: false, deepPointsIn: 0 };
}

export interface AnalysisOptions {
  marginM?: number;
  edgeStepM?: number;
  maxGridPoints?: number;
}

/** How a parcel meets the flood zones around it (see the top of this file). */
export function analyseParcelFlood(parcel: ParcelShape, pieces: readonly FloodPiece[], options: AnalysisOptions = {}): ParcelFloodAnalysis {
  const margin = options.marginM ?? MARGIN_M;
  const step = options.edgeStepM ?? EDGE_STEP_M;
  const maxPoints = options.maxGridPoints ?? MAX_GRID_POINTS;
  const reach: Record<Group, GroupReach> = { high: emptyReach(), floodway: emptyReach(), moderate: emptyReach() };

  const allRings = parcel.polygons.flat();
  const pbox = ringsBox(allRings);
  const polyBoxes = parcel.polygons.map(ringsBox);
  const lines = new Segments();
  for (const l of parcel.lines) for (let i = 0; i + 3 < l.length; i += 2) lines.add(l[i]!, l[i + 1]!, l[i + 2]!, l[i + 3]!);
  const inParcel = (x: number, y: number) => parcel.polygons.some((p, i) => boxesMeet(polyBoxes[i]!, [x, y, x, y]) && insideEvenOdd(p, x, y));

  // Only pieces that come within reach of the parcel matter.
  const near = pieces.filter((p) => boxesMeet(p.bbox, pbox, margin + step) && boxesMeet(p.square, pbox, margin + step));

  // The zone edges of each group, cut to their tile squares, near the parcel.
  const edges: Record<Group, Segments> = { high: new Segments(), floodway: new Segments(), moderate: new Segments() };
  const reachBox: Box = [pbox[0] - margin - step, pbox[1] - margin - step, pbox[2] + margin + step, pbox[3] + margin + step];
  for (const p of near) {
    const groups = groupsOf(p.cls);
    if (groups.length === 0) continue;
    for (const r of p.rings) {
      const n = r.length >> 1;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ax = r[2 * j]!;
        const ay = r[2 * j + 1]!;
        const bx = r[2 * i]!;
        const by = r[2 * i + 1]!;
        if (!boxesMeet([Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)], reachBox)) continue;
        const clip = clipSegment(ax, ay, bx, by, p.square);
        if (!clip || clip[1] <= clip[0]) continue;
        const x0 = ax + (bx - ax) * clip[0];
        const y0 = ay + (by - ay) * clip[0];
        const x1 = ax + (bx - ax) * clip[1];
        const y1 = ay + (by - ay) * clip[1];
        for (const g of groups) edges[g].add(x0, y0, x1, y1);
        // Walk the edge.
        const len = Math.hypot(x1 - x0, y1 - y0);
        const steps = Math.max(1, Math.ceil(len / step));
        for (let k = 0; k <= steps; k++) {
          const qx = x0 + ((x1 - x0) * k) / steps;
          const qy = y0 + ((y1 - y0) * k) / steps;
          if (qx < reachBox[0] || qx > reachBox[2] || qy < reachBox[1] || qy > reachBox[3]) continue;
          const d = lines.distance(qx, qy);
          const inside = inParcel(qx, qy);
          for (const g of groups) {
            const rg = reach[g];
            if (d < rg.nearM) rg.nearM = d;
            if (inside && d > rg.depthM) rg.depthM = d;
          }
        }
      }
    }
  }

  // The grid, by scanline.
  const width = pbox[2] - pbox[0];
  const height = pbox[3] - pbox[1];
  const spacing = Math.max(MIN_GRID_SPACING_M, Math.sqrt((width * height) / maxPoints));
  let points = 0;
  let deepPoints = 0;
  /** Grid points in no determined zone: x, y, and 1 if deep. Checked again below. */
  const unmapped: number[] = [];
  /** Grid points in each group, kept for test (b). */
  const inGroup: Record<Group, number[]> = { high: [], floodway: [], moderate: [] };
  for (let y = pbox[1] + spacing / 2; y < pbox[3]; y += spacing) {
    const parcelIv: number[] = [];
    for (const poly of parcel.polygons) parcelIv.push(...rowIntervals(poly, y));
    if (parcelIv.length === 0) continue;
    const groupIv: Record<Group, number[]> = { high: [], floodway: [], moderate: [] };
    const mappedIv: number[] = [];
    for (const p of near) {
      // A piece answers only inside its own tile square.
      if (y < p.square[1] || y > p.square[3] || y < p.bbox[1] || y > p.bbox[3]) continue;
      const iv = rowIntervals(p.rings, y);
      const cut: number[] = [];
      for (let k = 0; k < iv.length; k += 2) {
        const a = Math.max(iv[k]!, p.square[0]);
        const b = Math.min(iv[k + 1]!, p.square[2]);
        if (b >= a) cut.push(a, b);
      }
      if (cut.length === 0) continue;
      for (const g of groupsOf(p.cls)) groupIv[g].push(...cut);
      if (determined.has(p.cls)) mappedIv.push(...cut);
    }
    for (let x = pbox[0] + spacing / 2; x < pbox[2]; x += spacing) {
      if (!inIntervals(parcelIv, x)) continue;
      points++;
      const depth = lines.distance(x, y);
      const deep = depth >= margin;
      if (deep) deepPoints++;
      if (!inIntervals(mappedIv, x)) unmapped.push(x, y, deep ? 1 : 0);
      for (const g of GROUPS) {
        if (!inIntervals(groupIv[g], x)) continue;
        const rg = reach[g];
        if (depth > rg.depthM) rg.depthM = depth;
        if (deep) rg.deepPointsIn++;
        inGroup[g].push(x, y);
      }
    }
  }

  // A point in no zone counts as unmapped only if no determined zone lies
  // within GAP_TOLERANCE_M of it. FEMA's zones were cut at panel lines and
  // slivers under 0.1 m wide were dropped (pipeline/README.md), which leaves
  // hairline gaps a grid point can fall into.
  let unmappedPoints = 0;
  let deepUnmapped = 0;
  if (unmapped.length > 0) {
    const mappedEdges = new Segments();
    const box: Box = [pbox[0] - GAP_TOLERANCE_M, pbox[1] - GAP_TOLERANCE_M, pbox[2] + GAP_TOLERANCE_M, pbox[3] + GAP_TOLERANCE_M];
    for (const p of near) {
      if (!determined.has(p.cls)) continue;
      for (const r of p.rings) {
        const n = r.length >> 1;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const ax = r[2 * j]!;
          const ay = r[2 * j + 1]!;
          const bx = r[2 * i]!;
          const by = r[2 * i + 1]!;
          if (!boxesMeet([Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)], box)) continue;
          const clip = clipSegment(ax, ay, bx, by, p.square);
          if (!clip || clip[1] <= clip[0]) continue;
          mappedEdges.add(ax + (bx - ax) * clip[0], ay + (by - ay) * clip[0], ax + (bx - ax) * clip[1], ay + (by - ay) * clip[1]);
        }
      }
    }
    for (let k = 0; k < unmapped.length; k += 3) {
      if (mappedEdges.distance(unmapped[k]!, unmapped[k + 1]!, GAP_TOLERANCE_M) <= GAP_TOLERANCE_M) continue;
      unmappedPoints++;
      if (unmapped[k + 2] === 1) deepUnmapped++;
    }
  }

  // Test (b): a grid point of the parcel at least the margin from every edge of the zone.
  for (const g of GROUPS) {
    const rg = reach[g];
    if (rg.depthM >= margin) continue;
    const pts = inGroup[g];
    for (let k = 0; k < pts.length; k += 2) {
      if (edges[g].distance(pts[k]!, pts[k + 1]!, margin) >= margin) {
        rg.deepInZone = true;
        break;
      }
    }
  }

  return {
    high: reach.high,
    floodway: reach.floodway,
    moderate: reach.moderate,
    deepPoints,
    deepUnmapped,
    points,
    unmappedPoints,
    gridSpacingM: spacing,
    marginM: margin,
  };
}

/** How a group of zones meets the parcel, in the words' terms. */
export type Extent = 'none' | 'near' | 'part' | 'all';

/** Reads one group's reach against the margin. */
export function groupExtent(g: GroupReach, a: Pick<ParcelFloodAnalysis, 'deepPoints' | 'marginM'>): Extent {
  if (g.depthM >= a.marginM || g.deepInZone) return a.deepPoints > 0 && g.deepPointsIn === a.deepPoints ? 'all' : 'part';
  if (g.depthM > 0 || g.nearM < a.marginM) return 'near';
  return 'none';
}

/** The one finding the parcel sentence states. */
export type ParcelFloodVerdict =
  /** Part or all of the parcel is in the floodway. `highAll`: all of it is in the high-risk zone. */
  | { kind: 'floodway'; extent: 'part' | 'all'; highAll: boolean }
  | { kind: 'high'; extent: 'part' | 'all' }
  /** A high-risk zone comes within the margin, and the maps cannot say more. */
  | { kind: 'near-high' }
  /** FEMA's map does not say what the risk is for part or all of the parcel, and no high-risk zone is found. */
  | { kind: 'unmapped'; extent: 'part' | 'all' }
  /** No high-risk zone comes within the margin. `moderate`: part or all of the parcel is in a moderate-risk zone. */
  | { kind: 'clear'; moderate: 'part' | 'all' | null };

export function parcelVerdict(a: ParcelFloodAnalysis): ParcelFloodVerdict {
  const high = groupExtent(a.high, a);
  const floodway = groupExtent(a.floodway, a);
  if (floodway === 'part' || floodway === 'all') return { kind: 'floodway', extent: floodway, highAll: high === 'all' };
  if (high === 'part' || high === 'all') return { kind: 'high', extent: high };
  // Unmapped: judged on the points well inside the lines; a parcel too narrow for those is judged on all its points.
  const [n, un] = a.deepPoints > 0 ? [a.deepPoints, a.deepUnmapped] : [a.points, a.unmappedPoints];
  if (n > 0 && un === n) return { kind: 'unmapped', extent: 'all' };
  if (high === 'near') return { kind: 'near-high' };
  if (un > 0) return { kind: 'unmapped', extent: 'part' };
  const moderate = groupExtent(a.moderate, a);
  return { kind: 'clear', moderate: moderate === 'part' || moderate === 'all' ? moderate : null };
}
