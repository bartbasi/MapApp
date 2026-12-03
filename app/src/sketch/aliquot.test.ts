// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Sections are laid out in feet east and north of their south-west corner
// and put on the ground with Vincenty's direct formula (test-geodesic.ts),
// not with the code under test. Nested halving of a four-sided figure by
// midpoints is the same as bilinear interpolation between its corners at
// halves, quarters and eighths, so the expected corners of a part are
// worked out with that formula, apart from the code's midpoints.

import { describe, expect, it } from 'vitest';
import { groundDistanceM, type LngLatPair } from '../geo/ground';
import { aliquotPart, parseAliquot, type AliquotStep, type Quad } from './aliquot';
import { vincentyDirect, vincentyInverse } from './test-geodesic';
import type { XY } from './traverse';

const FT = 0.3048;
const SW: LngLatPair = [-88.0912, 40.0521];

const ground = (p: XY): LngLatPair => (p[0] === 0 && p[1] === 0 ? SW : vincentyDirect(SW, (Math.atan2(p[0], p[1]) * 180) / Math.PI, Math.hypot(p[0], p[1]) * FT));
const plane = (p: LngLatPair): XY => {
  const inv = vincentyInverse(SW, p);
  const a = (inv.azimuthDeg * Math.PI) / 180;
  return [(inv.distanceM / FT) * Math.sin(a), (inv.distanceM / FT) * Math.cos(a)];
};

function section(q: Quad<XY>): Quad<LngLatPair> {
  return { ne: ground(q.ne), nw: ground(q.nw), sw: ground(q.sw), se: ground(q.se) };
}

/** The point at u (west to east) and v (south to north) between four corners. */
function bilinear(q: Quad<XY>, u: number, v: number): XY {
  const w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v];
  const pts = [q.sw, q.se, q.ne, q.nw];
  return [pts.reduce((s, p, i) => s + w[i]! * p[0], 0), pts.reduce((s, p, i) => s + w[i]! * p[1], 0)];
}

function steps(text: string): AliquotStep[] {
  const p = parseAliquot(text);
  if (!p.ok) throw new Error(`not read: ${text}`);
  return p.steps;
}

const PERFECT: Quad<XY> = { ne: [5280, 5280], nw: [0, 5280], sw: [0, 0], se: [5280, 0] };
const SKEWED: Quad<XY> = { ne: [5250, 5310], nw: [-30, 5260], sw: [0, 0], se: [5300, -40] };

describe('reading an aliquot description', () => {
  const se = { kind: 'quarter', which: 'se' } as const;
  const nw = { kind: 'quarter', which: 'nw' } as const;
  const ne = { kind: 'quarter', which: 'ne' } as const;
  const cases: [string, AliquotStep[]][] = [
    ['NW 1/4 of the SE 1/4', [se, nw]],
    ['NW¼ SE¼', [se, nw]],
    ['the Northwest Quarter of the Southeast Quarter of Section 12, Township 19 North, Range 8 East of the Third Principal Meridian', [se, nw]],
    ['NW/4 SE/4', [se, nw]],
    ['N 1/2 of the NE 1/4', [ne, { kind: 'half', which: 'n' }]],
    ['N½NE¼', [ne, { kind: 'half', which: 'n' }]],
    ['NENW', [nw, ne]],
    ['E2SW', [{ kind: 'quarter', which: 'sw' }, { kind: 'half', which: 'e' }]],
    ['the East 330 feet of the NE 1/4', [ne, { kind: 'strip', side: 'e', feet: 330 }]],
    ['the West 20 rods of the NW/4', [{ kind: 'quarter', which: 'nw' }, { kind: 'strip', side: 'w', feet: 330 }]],
    ['the North 20 acres of the SE 1/4', [se, { kind: 'strip', side: 'n', acres: 20 }]],
    ['S 1/2 of the N 1/2 of the NE 1/4', [ne, { kind: 'half', which: 'n' }, { kind: 'half', which: 's' }]],
    ['South Half of the Northeast Quarter', [ne, { kind: 'half', which: 's' }]],
  ];
  it.each(cases)('%s', (text, want) => {
    expect(parseAliquot(text)).toEqual({ ok: true, steps: want });
  });

  it('refuses what it cannot draw, saying where', () => {
    expect(parseAliquot('NW 1/4 and the NE 1/4')).toEqual({ ok: false, problem: 'several-parts', at: 7, text: 'and' });
    expect(parseAliquot('NW 1/4 except the North 200 feet')).toEqual({ ok: false, problem: 'several-parts', at: 7, text: 'except' });
    expect(parseAliquot('Lot 3 of the NW 1/4')).toEqual({ ok: false, problem: 'unreadable', at: 0, text: 'Lot' });
    expect(parseAliquot('  ')).toEqual({ ok: false, problem: 'empty' });
  });
});

describe('a perfect one-mile section', () => {
  const corners = section(PERFECT);

  it('puts the NW 1/4 of the SE 1/4 at its place, 40 acres', () => {
    const got = aliquotPart(corners, steps('NW 1/4 of the SE 1/4'));
    if (!got.ok) throw new Error(got.problem.kind);
    const want: Quad<XY> = { ne: [3960, 2640], nw: [2640, 2640], sw: [2640, 1320], se: [3960, 1320] };
    for (const k of ['ne', 'nw', 'sw', 'se'] as const) expect(groundDistanceM(got.part.corners[k], ground(want[k])), k).toBeLessThan(0.001);
    expect(got.part.areaAcres).toBeCloseTo(40, 3);
    expect(got.part.nominalAcres).toBe(40);
    expect(got.part.irregular).toBe(false);
    expect(got.part.sidesFt.north).toBeCloseTo(5280, 2);
  });

  it('draws halves and strips', () => {
    const half = aliquotPart(corners, steps('N 1/2 of the NE 1/4'));
    if (!half.ok) throw new Error('half');
    expect(half.part.areaAcres).toBeCloseTo(80, 3);
    expect(groundDistanceM(half.part.corners.sw, ground([2640, 3960]))).toBeLessThan(0.001);

    const east = aliquotPart(corners, steps('the East 330 feet of the NE 1/4'));
    if (!east.ok) throw new Error('east');
    expect(east.part.areaAcres).toBeCloseTo(20, 3);
    expect(east.part.nominalAcres).toBeNull();
    expect(groundDistanceM(east.part.corners.nw, ground([4950, 5280]))).toBeLessThan(0.001);
    expect(groundDistanceM(east.part.corners.sw, ground([4950, 2640]))).toBeLessThan(0.001);

    const north = aliquotPart(corners, steps('the North 20 acres of the SE 1/4'));
    if (!north.ok) throw new Error('north');
    expect(north.part.areaAcres).toBeCloseTo(20, 3);
    expect(north.part.nominalAcres).toBe(20);
    expect(groundDistanceM(north.part.corners.sw, ground([2640, 2310]))).toBeLessThan(0.001);
  });

  it('starts from a quarter whose corners the user found', () => {
    const quarter: Quad<LngLatPair> = { ne: ground([5280, 2640]), nw: ground([2640, 2640]), sw: ground([2640, 0]), se: ground([5280, 0]) };
    const got = aliquotPart(quarter, steps('NW 1/4 of the SE 1/4'), [{ kind: 'quarter', which: 'se' }]);
    if (!got.ok) throw new Error(got.problem.kind);
    expect(groundDistanceM(got.part.corners.ne, ground([3960, 2640]))).toBeLessThan(0.001);
    expect(got.part.irregular).toBe(false);
    expect(aliquotPart(quarter, steps('NW 1/4 of the SE 1/4'), [{ kind: 'quarter', which: 'ne' }])).toEqual({ ok: false, problem: { kind: 'outer-mismatch' } });
  });
});

describe('a skewed section', () => {
  const corners = section(SKEWED);

  it('puts each part where proportional measure puts it', () => {
    const cases: [string, [number, number, number, number]][] = [
      // [u west, u east, v south, v north]
      ['NW 1/4 of the SE 1/4', [0.5, 0.75, 0.25, 0.5]],
      ['N 1/2 of the NE 1/4', [0.5, 1, 0.75, 1]],
      ['SW 1/4', [0, 0.5, 0, 0.5]],
      ['NE 1/4 of the NW 1/4 of the SW 1/4', [0.125, 0.25, 0.375, 0.5]],
      ['W 1/2 of the SE 1/4', [0.5, 0.75, 0, 0.5]],
    ];
    for (const [text, [u0, u1, v0, v1]] of cases) {
      const got = aliquotPart(corners, steps(text));
      if (!got.ok) throw new Error(text);
      const want: Quad<XY> = { ne: bilinear(SKEWED, u1, v1), nw: bilinear(SKEWED, u0, v1), sw: bilinear(SKEWED, u0, v0), se: bilinear(SKEWED, u1, v0) };
      for (const k of ['ne', 'nw', 'sw', 'se'] as const) expect(groundDistanceM(got.part.corners[k], ground(want[k])), `${text} ${k}`).toBeLessThan(0.002);
    }
  });

  it('cuts a strip square to its side, at the distance given', () => {
    const got = aliquotPart(corners, steps('the East 330 feet of the NE 1/4'));
    if (!got.ok) throw new Error('strip');
    const p = got.part.corners;
    const [ne, se, nw, sw] = [plane(p.ne), plane(p.se), plane(p.nw), plane(p.sw)];
    // Distance of each new corner from the east line, square to it.
    const ex = ne[0] - se[0];
    const ey = ne[1] - se[1];
    const len = Math.hypot(ex, ey);
    const off = (q: XY) => Math.abs(ex * (q[1] - se[1]) - ey * (q[0] - se[0])) / len;
    expect(off(nw)).toBeCloseTo(330, 2);
    expect(off(sw)).toBeCloseTo(330, 2);
  });

  it('gives the area on the ground beside the nominal, and calls a far-off figure irregular', () => {
    const got = aliquotPart(corners, steps('NW 1/4 of the SE 1/4'));
    if (!got.ok) throw new Error('part');
    // In a skewed figure the parts are not equal: this one is not a sixteenth of the section. Its area is the
    // shoelace sum over its corners from the bilinear formula.
    const r = [bilinear(SKEWED, 0.75, 0.5), bilinear(SKEWED, 0.5, 0.5), bilinear(SKEWED, 0.5, 0.25), bilinear(SKEWED, 0.75, 0.25)];
    let s = 0;
    for (let i = 0; i < 4; i++) s += r[i]![0] * r[(i + 1) % 4]![1] - r[(i + 1) % 4]![0] * r[i]![1];
    expect(got.part.areaAcres).toBeCloseTo(s / 2 / 43560, 3);
    expect(got.part.areaAcres).toBeCloseTo(40.3696, 3);
    expect(got.part.nominalAcres).toBe(40);
    expect(got.part.irregular).toBe(false);

    const odd = section({ ne: [4000, 5280], nw: [0, 5280], sw: [0, 0], se: [5280, 0] });
    const far = aliquotPart(odd, steps('NW 1/4 of the SE 1/4'));
    expect(far.ok && far.part.irregular).toBe(true);
  });

  it('refuses corners given in the wrong places, and strips wider than their tract', () => {
    const swapped = { ...corners, ne: corners.sw, sw: corners.ne };
    expect(aliquotPart(swapped, steps('NE 1/4'))).toEqual({ ok: false, problem: { kind: 'corners-out-of-order' } });
    expect(aliquotPart(corners, steps('the East 3000 feet of the NE 1/4'))).toEqual({ ok: false, problem: { kind: 'strip-too-large', step: 1 } });
    expect(aliquotPart(corners, steps('the North 200 acres of the SE 1/4'))).toEqual({ ok: false, problem: { kind: 'strip-too-large', step: 1 } });
  });
});
