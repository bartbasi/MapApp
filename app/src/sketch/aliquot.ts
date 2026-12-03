// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Aliquot parts of a section ("the NW 1/4 of the SE 1/4", "the N 1/2 of the
// NE 1/4", "the East 330 feet of the NE 1/4"), drawn from the four corners
// of the section as the user gives them: standing on them, or tapping them
// or the road crossings that stand in for them. The app has no open,
// accurate section corner data.
//
// THE RULE: PROPORTIONAL SUBDIVISION OF A REGULAR SECTION
//
// As surveyors subdivide a regular section: a quarter corner is midway
// between the two section corners on its line; the center of the section
// is where the lines between opposite quarter corners cross; a sixteenth
// corner is midway between the corners on its line; and so on down. The
// lines between midpoints of opposite sides of any four-sided figure cross
// at the average of its four corners, which is how the center is found
// here. Each part is cut from its parent the same way, so the parts nest.
//
// A strip ("the East 330 feet of", "the North 20 acres of") is cut by a line
// parallel to the named side: at that distance from it, measured square to
// it, or placed so the strip holds that area. That is the usual reading; a
// deed or a court can read it otherwise, and the result says so.
//
// WHAT THIS CANNOT DO
//
// - Real sections are not perfect squares. The original survey left
//   excesses and shortages, mostly thrown into the north and west rows of a
//   township (sections 1 to 7, 18, 19, 30 and 31), where the parts along
//   the north or west edge are government lots, not aliquot parts. Those
//   cannot be drawn by this rule.
// - Quarter corners were set by the original surveyors, not computed. A
//   quarter corner found on the ground can sit well off the midpoint.
// - The lines are only as good as the four corners given. Each drawn corner
//   is an average of the four, so it is off by no more than the worst of
//   them, and by about that much near that corner.
// - Exceptions ("except the North 200 feet") and parts joined by "and" are
//   not read: each part is drawn on its own.

import { ringAreaM2, type LngLatPair } from '../geo/ground';
import { METERS_PER_FOOT, SQ_FT_PER_ACRE } from './calls';
import { geodesicDirect, geodesicInverse } from './geodesic';
import type { XY } from './traverse';

export type QuarterName = 'ne' | 'nw' | 'sw' | 'se';
export type SideName = 'n' | 's' | 'e' | 'w';

export type AliquotStep =
  | { kind: 'quarter'; which: QuarterName }
  | { kind: 'half'; which: SideName }
  /** A strip along one side, a distance in feet wide or holding an area in acres. */
  | { kind: 'strip'; side: SideName; feet: number }
  | { kind: 'strip'; side: SideName; acres: number };

export type AliquotParse =
  | { ok: true; steps: AliquotStep[] }
  | { ok: false; problem: 'unreadable'; at: number; text: string }
  | { ok: false; problem: 'several-parts'; at: number; text: string }
  | { ok: false; problem: 'empty' };

/** Four corners of a four-sided tract. */
export interface Quad<P> {
  ne: P;
  nw: P;
  sw: P;
  se: P;
}

const SIDE: Record<string, SideName> = { n: 'n', north: 'n', s: 's', south: 's', e: 'e', east: 'e', w: 'w', west: 'w' };
const QUARTER: Record<string, QuarterName> = { ne: 'ne', northeast: 'ne', nw: 'nw', northwest: 'nw', sw: 'sw', southwest: 'sw', se: 'se', southeast: 'se' };
const STRIP_UNIT: Record<string, number | 'acres'> = {
  feet: 1, foot: 1, ft: 1, "'": 1, rods: 16.5, rod: 16.5, rd: 16.5, chains: 66, chain: 66, ch: 66, acres: 'acres', acre: 'acres', ac: 'acres',
};

/**
 * Reads an aliquot description into steps, from the section down: "NW 1/4
 * of the SE 1/4" gives the SE quarter, then its NW quarter. Text after
 * "Section", "Township" or "Range" is the section's own name and is left
 * for the user; the section is whatever the four corners outline.
 */
export function parseAliquot(text: string): AliquotParse {
  const norm = text.toLowerCase().replace(/[¼]/g, ' 1/4 ').replace(/[½]/g, ' 1/2 ').replace(/[’′]/g, "'");
  const steps: AliquotStep[] = [];
  let i = 0;
  const skip = /^(?:[\s,.;:]+|the\b|of\b|that\b|part\b|all\b|lying\b|in\b)/;
  const stop = /^(?:section|sec\b|township|twp|range|rge|t\s*\d|\d+\s*(?:th|st|nd|rd)\s+p|third\b|principal\b|county\b)/;
  const several = /^(?:and\b|&|except\b|excepting\b|less\b|but\b)/;
  const strip = /^(north|south|east|west|n|s|e|w)\.?\s*(\d+(?:\.\d+)?)\s*(feet|foot|ft|'|rods|rod|rd|chains|chain|ch|acres|acre|ac)\.?/;
  const quarter = /^(northeast|northwest|southeast|southwest|ne|nw|se|sw)\.?\s*(?:1\s*\/\s*4|\/\s*4|quarter|qtr\.?|q(?![a-z])|4(?![\d/]))?/;
  const half = /^(north|south|east|west|n|s|e|w)\.?\s*(?:1\s*\/\s*2|\/\s*2|half|2(?![\d/]))/;
  while (i < norm.length) {
    const rest = norm.slice(i);
    let m = skip.exec(rest);
    if (m && m[0].length > 0) {
      i += m[0].length;
      continue;
    }
    if (stop.test(rest)) break;
    if ((m = several.exec(rest))) return { ok: false, problem: 'several-parts', at: i, text: text.slice(i, i + m[0].length) };
    if ((m = strip.exec(rest))) {
      const side = SIDE[m[1]!]!;
      const unit = STRIP_UNIT[m[3]!]!;
      const n = Number(m[2]);
      steps.push(unit === 'acres' ? { kind: 'strip', side, acres: n } : { kind: 'strip', side, feet: n * unit });
      i += m[0].length;
      continue;
    }
    if ((m = half.exec(rest))) {
      steps.push({ kind: 'half', which: SIDE[m[1]!]! });
      i += m[0].length;
      continue;
    }
    if ((m = quarter.exec(rest))) {
      steps.push({ kind: 'quarter', which: QUARTER[m[1]!]! });
      i += m[0].length;
      continue;
    }
    const word = /^\S+/.exec(rest)![0];
    return { ok: false, problem: 'unreadable', at: i, text: text.slice(i, i + word.length) };
  }
  if (steps.length === 0) return { ok: false, problem: 'empty' };
  return { ok: true, steps: steps.reverse() };
}

const mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** The center of a tract: where the lines between the midpoints of opposite sides cross, which is the average of its corners. */
function center(q: Quad<XY>): XY {
  return [(q.ne[0] + q.nw[0] + q.sw[0] + q.se[0]) / 4, (q.ne[1] + q.nw[1] + q.sw[1] + q.se[1]) / 4];
}

export function quarterOf(q: Quad<XY>, which: QuarterName): Quad<XY> {
  const n = mid(q.nw, q.ne);
  const s = mid(q.sw, q.se);
  const e = mid(q.ne, q.se);
  const w = mid(q.nw, q.sw);
  const c = center(q);
  switch (which) {
    case 'ne':
      return { ne: q.ne, nw: n, sw: c, se: e };
    case 'nw':
      return { ne: n, nw: q.nw, sw: w, se: c };
    case 'sw':
      return { ne: c, nw: w, sw: q.sw, se: s };
    case 'se':
      return { ne: e, nw: c, sw: s, se: q.se };
  }
}

export function halfOf(q: Quad<XY>, which: SideName): Quad<XY> {
  const n = mid(q.nw, q.ne);
  const s = mid(q.sw, q.se);
  const e = mid(q.ne, q.se);
  const w = mid(q.nw, q.sw);
  switch (which) {
    case 'n':
      return { ne: q.ne, nw: q.nw, sw: w, se: e };
    case 's':
      return { ne: e, nw: w, sw: q.sw, se: q.se };
    case 'e':
      return { ne: q.ne, nw: n, sw: s, se: q.se };
    case 'w':
      return { ne: n, nw: q.nw, sw: q.sw, se: s };
  }
}

/** Where the line through p along d meets the line from a to b, as the fraction along a→b; null if parallel. */
function meet(p: XY, d: XY, a: XY, b: XY): number | null {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const den = d[0] * ey - d[1] * ex;
  if (Math.abs(den) < 1e-12) return null;
  return (d[0] * (p[1] - a[1]) - d[1] * (p[0] - a[0])) / den;
}

export function quadAreaSqFt(q: Quad<XY>): number {
  const r = [q.ne, q.nw, q.sw, q.se];
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % 4]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s / 2);
}

/** The strip along a side, feet wide measured square to that side; null if wider than the tract. */
export function stripOf(q: Quad<XY>, side: SideName, feet: number): Quad<XY> | null {
  // The named side runs from p0 to p1; the two sides that meet it run from its ends to the far corners.
  const [p0, p1, far0, far1] =
    side === 'e' ? [q.se, q.ne, q.sw, q.nw] : side === 'w' ? [q.sw, q.nw, q.se, q.ne] : side === 'n' ? [q.nw, q.ne, q.sw, q.se] : [q.sw, q.se, q.nw, q.ne];
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  // The normal pointing into the tract.
  let nx = -dy / len;
  let ny = dx / len;
  const c = center(q);
  if ((c[0] - p0[0]) * nx + (c[1] - p0[1]) * ny < 0) [nx, ny] = [-nx, -ny];
  const p: XY = [p0[0] + nx * feet, p0[1] + ny * feet];
  const t0 = meet(p, [dx, dy], p0, far0);
  const t1 = meet(p, [dx, dy], p1, far1);
  if (t0 === null || t1 === null || !(t0 > 0 && t0 < 1 && t1 > 0 && t1 < 1)) return null;
  const c0: XY = [p0[0] + (far0[0] - p0[0]) * t0, p0[1] + (far0[1] - p0[1]) * t0];
  const c1: XY = [p1[0] + (far1[0] - p1[0]) * t1, p1[1] + (far1[1] - p1[1]) * t1];
  switch (side) {
    case 'e':
      return { ne: q.ne, nw: c1, sw: c0, se: q.se };
    case 'w':
      return { ne: c1, nw: q.nw, sw: q.sw, se: c0 };
    case 'n':
      return { ne: q.ne, nw: q.nw, sw: c0, se: c1 };
    case 's':
      return { ne: c1, nw: c0, sw: q.sw, se: q.se };
  }
}

/** The strip along a side holding an area, found by halving the width; null if the tract is smaller. */
export function stripByAreaOf(q: Quad<XY>, side: SideName, sqft: number): Quad<XY> | null {
  if (!(sqft > 0) || sqft >= quadAreaSqFt(q)) return null;
  let lo = 0;
  let hi = 1;
  while (stripOf(q, side, hi) && quadAreaSqFt(stripOf(q, side, hi)!) < sqft) hi *= 2;
  for (let k = 0; k < 80; k++) {
    const midW = (lo + hi) / 2;
    const s = stripOf(q, side, midW);
    if (s && quadAreaSqFt(s) < sqft) lo = midW;
    else hi = midW;
  }
  return stripOf(q, side, (lo + hi) / 2);
}

export type StepResult = { ok: true; quad: Quad<XY> } | { ok: false; step: number };

/** Applies steps to a tract in turn. */
export function applySteps(q: Quad<XY>, steps: readonly AliquotStep[]): StepResult {
  let cur = q;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    let next: Quad<XY> | null;
    if (s.kind === 'quarter') next = quarterOf(cur, s.which);
    else if (s.kind === 'half') next = halfOf(cur, s.which);
    else if ('feet' in s) next = stripOf(cur, s.side, s.feet);
    else next = stripByAreaOf(cur, s.side, s.acres * SQ_FT_PER_ACRE);
    if (!next) return { ok: false, step: i };
    cur = next;
  }
  return { ok: true, quad: cur };
}

/** A regular section, 5,280 ft square, in the plane. */
export const PERFECT_SECTION: Quad<XY> = { ne: [5280, 5280], nw: [0, 5280], sw: [0, 0], se: [5280, 0] };

/** The nominal acres of a part of a regular section; null when a strip by feet makes it depend on the section's shape. */
export function nominalAcres(steps: readonly AliquotStep[]): number | null {
  let acres = 640;
  for (const s of steps) {
    if (s.kind === 'quarter') acres /= 4;
    else if (s.kind === 'half') acres /= 2;
    else if ('acres' in s) acres = s.acres;
    else return null;
  }
  return acres;
}

export type AliquotProblem =
  /** The four corners are not north-east, north-west, south-west and south-east of each other. */
  | { kind: 'corners-out-of-order' }
  /** A strip is wider than its tract, or holds more than it. */
  | { kind: 'strip-too-large'; step: number };

export interface AliquotResult {
  /** The part's corners. */
  corners: Quad<LngLatPair>;
  /** The outline, counterclockwise from the north-east corner, not repeating it. */
  ring: LngLatPair[];
  /** Its area on the ground. */
  areaAcres: number;
  /** What a regular section would give, or null. */
  nominalAcres: number | null;
  /** The given tract's sides on the ground, in feet, and what a regular section's would be (null after a strip by feet). */
  sidesFt: { north: number; south: number; east: number; west: number };
  nominalSideFt: { ns: number; ew: number } | null;
  /** True when a side of the given tract differs from the regular figure by more than IRREGULAR_SHARE. */
  irregular: boolean;
}

/** A side more than this share longer or shorter than a regular section's is called irregular. */
export const IRREGULAR_SHARE = 0.1;

/**
 * Draws an aliquot part. `corners` are the corners of the tract named by
 * `outer` (the section itself when `outer` is empty, or for example the SE
 * 1/4 if those are the corners the user found); `steps` are the full
 * description from the section down, and must begin with `outer`.
 */
export function aliquotPart(
  corners: Quad<LngLatPair>,
  steps: readonly AliquotStep[],
  outer: readonly AliquotStep[] = [],
): { ok: true; part: AliquotResult } | { ok: false; problem: AliquotProblem | { kind: 'outer-mismatch' } } {
  if (outer.length > steps.length || outer.some((s, i) => JSON.stringify(s) !== JSON.stringify(steps[i]))) return { ok: false, problem: { kind: 'outer-mismatch' } };
  const origin: LngLatPair = [
    (corners.ne[0] + corners.nw[0] + corners.sw[0] + corners.se[0]) / 4,
    (corners.ne[1] + corners.nw[1] + corners.sw[1] + corners.se[1]) / 4,
  ];
  const toPlane = (p: LngLatPair): XY => {
    const inv = geodesicInverse(origin, p);
    const d = inv.distanceM / METERS_PER_FOOT;
    const a = (inv.azimuthDeg * Math.PI) / 180;
    return [d * Math.sin(a), d * Math.cos(a)];
  };
  const toGround = (p: XY): LngLatPair => {
    const d = Math.hypot(p[0], p[1]) * METERS_PER_FOOT;
    const az = (Math.atan2(p[0], p[1]) * 180) / Math.PI;
    return geodesicDirect(origin, az, d).at;
  };
  const q: Quad<XY> = { ne: toPlane(corners.ne), nw: toPlane(corners.nw), sw: toPlane(corners.sw), se: toPlane(corners.se) };
  // Each corner must lie on its own side: north corners north of south ones, east corners east of west ones, and the figure not folded.
  const ordered =
    q.ne[1] > q.se[1] && q.nw[1] > q.sw[1] && q.ne[0] > q.nw[0] && q.se[0] > q.sw[0] && isConvexCcw([q.ne, q.nw, q.sw, q.se]);
  if (!ordered) return { ok: false, problem: { kind: 'corners-out-of-order' } };
  const inner = steps.slice(outer.length);
  const got = applySteps(q, inner);
  if (!got.ok) return { ok: false, problem: { kind: 'strip-too-large', step: got.step + outer.length } };
  const part = got.quad;
  const ll: Quad<LngLatPair> = { ne: toGround(part.ne), nw: toGround(part.nw), sw: toGround(part.sw), se: toGround(part.se) };
  const ring = [ll.ne, ll.nw, ll.sw, ll.se];
  const sideFt = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const sidesFt = { north: sideFt(q.nw, q.ne), south: sideFt(q.sw, q.se), east: sideFt(q.se, q.ne), west: sideFt(q.sw, q.nw) };
  const regular = applySteps(PERFECT_SECTION, outer);
  let nominalSideFt: AliquotResult['nominalSideFt'] = null;
  let irregular = false;
  if (regular.ok && !outer.some((s) => s.kind === 'strip')) {
    const r = regular.quad;
    nominalSideFt = { ew: sideFt(r.nw, r.ne), ns: sideFt(r.se, r.ne) };
    const off = (got: number, want: number) => Math.abs(got - want) > IRREGULAR_SHARE * want;
    irregular = off(sidesFt.north, nominalSideFt.ew) || off(sidesFt.south, nominalSideFt.ew) || off(sidesFt.east, nominalSideFt.ns) || off(sidesFt.west, nominalSideFt.ns);
  }
  return {
    ok: true,
    part: {
      corners: ll,
      ring,
      areaAcres: ringAreaM2(ring) / (SQ_FT_PER_ACRE * METERS_PER_FOOT * METERS_PER_FOOT),
      nominalAcres: nominalAcres(steps),
      sidesFt,
      nominalSideFt,
      irregular,
    },
  };
}

function isConvexCcw(r: readonly XY[]): boolean {
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % r.length]!;
    const c = r[(i + 2) % r.length]!;
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <= 0) return false;
  }
  return true;
}
