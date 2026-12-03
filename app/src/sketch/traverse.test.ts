// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Three made-up lots with known geometry. The five-sided lot's corners,
// gap and area were worked out apart from this code (plain trigonometry in
// Python from the bearings and distances as typed below).

import { describe, expect, it } from 'vitest';
import type { CurveCall, LineCall } from './calls';
import { closureVerdict, findFaults } from './closure';
import { parseDescription } from './parse-description';
import { fourSidedCalls, rectangleCalls } from './shapes';
import { compassAdjust, legPoints, walkCalls, type XY } from './traverse';

const RECTANGLE = `N 0°00'00" E 132.00 ft; S 90°00'00" E 66.00 ft; S 0°00'00" E 132.00 ft; N 90°00'00" W 66.00 ft`;

const FIVE_SIDED = [
  `N 83°39'35" E 181.11 ft`,
  `N 12°05'41" E 143.18 ft`,
  `N 59°44'37" W 138.92 ft`,
  `S 45°00'00" W 155.56 ft`,
  `S 9°27'44" E 121.66 ft`,
].join('; ');

const CURVED =
  `N 0°00'00" E 150.00 ft; N 90°00'00" E 100.00 ft; S 0°00'00" E 150.00 ft; ` +
  `thence along a curve to the right having a radius of 100.00 feet and a central angle of 60°00'00", the chord of which bears S 90°00'00" W, 100.00 feet`;

function walk(text: string) {
  const p = parseDescription(text);
  expect(p.unreadable).toEqual([]);
  return { calls: p.calls, t: walkCalls(p.calls) };
}

function expectPoints(got: readonly XY[], want: readonly XY[], digits: number): void {
  expect(got).toHaveLength(want.length);
  got.forEach((p, i) => {
    expect(p[0], `point ${i} east`).toBeCloseTo(want[i]![0], digits);
    expect(p[1], `point ${i} north`).toBeCloseTo(want[i]![1], digits);
  });
}

describe('a rectangle', () => {
  it('has its corners, area and closure', () => {
    const { t } = walk(RECTANGLE);
    expectPoints(t.points, [[0, 0], [0, 132], [66, 132], [66, 0], [0, 0]], 9);
    expect(t.areaSqFt).toBeCloseTo(8712, 6);
    expect(t.perimeterFt).toBe(396);
    expect(t.closure.gapFt).toBeLessThan(1e-9);
    expect(closureVerdict(t)).toBe('closes-well');
    expect(t.legs.map((l) => l.lengthFt)).toEqual([132, 66, 132, 66]);
  });
});

describe('an irregular five-sided lot', () => {
  it('has the corners, area and closure worked out by hand', () => {
    const { t } = walk(FIVE_SIDED);
    expectPoints(
      t.points,
      [
        [0, 0],
        [180.002253, 20.000524],
        [210.002543, 160.002292],
        [90.006319, 229.999954],
        [-19.991212, 120.002423],
        [0.00936, -0.002297],
      ],
      5,
    );
    expect(t.perimeterFt).toBeCloseTo(740.43, 9);
    expect(t.closure.gapFt).toBeCloseTo(0.009637, 5);
    expect(t.closure.azimuthDeg).toBeCloseTo(283.7885, 3);
    expect(t.closure.ratio).toBeCloseTo(76830.05, 0);
    expect(t.areaSqFt).toBeCloseTo(36948.9234, 3);
    expect(closureVerdict(t)).toBe('closes-well');
  });

  it('adjusts by the compass rule into a figure that closes, leaving the as-written figure alone', () => {
    const { t } = walk(FIVE_SIDED);
    const a = compassAdjust(t);
    expect(a.closure.gapFt).toBe(0);
    const last = a.points[a.points.length - 1]!;
    expect(Math.hypot(last[0], last[1])).toBeLessThan(1e-9);
    // The second corner moves back by its share (181.11 of 740.43) of the gap.
    const share = 181.11 / 740.43;
    expect(a.points[1]![0]).toBeCloseTo(180.002253 - 0.00936 * share, 5);
    expect(a.points[1]![1]).toBeCloseTo(20.000524 + 0.002297 * share, 5);
    expect(a.legs.map((l) => l.call.kind)).toEqual(['line', 'line', 'line', 'line', 'line']);
    // The as-written traverse is unchanged.
    expect(t.closure.gapFt).toBeCloseTo(0.009637, 5);
  });
});

describe('a lot with one curved side', () => {
  it('has its corners, the curve, the area with the bulge, and closure', () => {
    const { calls, t } = walk(CURVED);
    expect((calls[3] as CurveCall).deltaDeg).toBe(60);
    expectPoints(t.points, [[0, 0], [0, 150], [100, 150], [100, 0], [0, 0]], 9);
    // 150 x 100, plus the sliver between a 60 degree arc of radius 100 and its chord: 5000 (π/3 − sin 60°).
    expect(t.areaSqFt).toBeCloseTo(15000 + 5000 * (Math.PI / 3 - Math.sqrt(3) / 2), 6);
    expect(t.areaSqFt).toBeCloseTo(15905.8611, 3);
    expect(t.legs[3]!.lengthFt).toBeCloseTo((100 * Math.PI) / 3, 9);
    expect(t.perimeterFt).toBeCloseTo(400 + (100 * Math.PI) / 3, 9);
    expect(t.closure.gapFt).toBeLessThan(1e-9);
  });

  it('draws the curve bulging out of the lot, on its circle', () => {
    const { t } = walk(CURVED);
    const pts = legPoints(t.legs[3]!);
    expectPoints([pts[0]!, pts[pts.length - 1]!], [[100, 0], [0, 0]], 9);
    // A right turn walking west has its center to the north: at (50, 86.60).
    const c: XY = [50, 100 * Math.cos(Math.PI / 6)];
    for (const p of pts) expect(Math.hypot(p[0] - c[0], p[1] - c[1])).toBeCloseTo(100, 9);
    // Its middle is the lowest point, 13.40 ft south of the chord.
    const lowest = Math.min(...pts.map((p) => p[1]));
    expect(lowest).toBeCloseTo(100 * Math.cos(Math.PI / 6) - 100, 9);
  });

  it('takes the sliver away when the curve bulges in', () => {
    const p = parseDescription(CURVED.replace('to the right', 'to the left'));
    const t = walkCalls(p.calls);
    expect(t.areaSqFt).toBeCloseTo(15000 - 5000 * (Math.PI / 3 - Math.sqrt(3) / 2), 6);
  });
});

describe('closure verdicts', () => {
  const box = (gap: number): LineCall[] =>
    [
      [0, 1000],
      [90, 1000],
      [180, 1000],
      [270, 1000 - gap],
    ].map(([az, d]) => ({ kind: 'line', bearing: { azimuthDeg: az!, form: 'quadrant', text: '' }, distanceFt: d!, span: null, notes: [] }));
  it.each([
    [0.4, 'closes-well'],
    [0.79, 'closes-well'],
    [0.81, 'closes-loosely'],
    [7.9, 'closes-loosely'],
    [8.01, 'does-not-close'],
  ])('a 4,000 ft perimeter with a %s ft gap', (gap, verdict) => {
    // 1 in 5,000 of 3,999.x ft is just under 0.8 ft; 1 in 500 just under 8 ft.
    expect(closureVerdict(walkCalls(box(gap)))).toBe(verdict);
  });

  it('needs two calls', () => {
    expect(closureVerdict(walkCalls(box(0).slice(0, 1)))).toBe('too-few-calls');
  });
});

describe('the fault finder', () => {
  it('names the call with a swapped quadrant letter', () => {
    const wrong = FIVE_SIDED.replace(`N 59°44'37" W`, `S 59°44'37" W`);
    const p = parseDescription(wrong);
    const t = walkCalls(p.calls);
    expect(closureVerdict(t)).toBe('does-not-close');
    const f = findFaults(p.calls);
    expect(f.mostLikely?.index).toBe(2);
    expect(f.mostLikely?.kind).toBe('north-south-swapped');
    expect((f.mostLikely?.fixed as LineCall).bearing.azimuthDeg).toBeCloseTo(360 - (59 + 44 / 60 + 37 / 3600), 9);
    expect(f.mostLikely?.gapAfterFt).toBeCloseTo(0.009637, 5);
    // The gap, as the call that would close it.
    expect(f.closingDistanceFt).toBeCloseTo(2 * 138.92 * Math.cos(((59 + 44 / 60 + 37 / 3600) * Math.PI) / 180), 2);
  });

  it('names a swapped east and west letter', () => {
    const p = parseDescription(FIVE_SIDED.replace(`N 12°05'41" E`, `N 12°05'41" W`));
    const f = findFaults(p.calls);
    expect(f.mostLikely).toMatchObject({ index: 1, kind: 'east-west-swapped' });
  });

  it('cannot see a curve turned the wrong way, whose chord still closes (only the area changes)', () => {
    const p = parseDescription(CURVED.replace('to the right', 'to the left'));
    expect(findFaults(p.calls).suspects).toEqual([]);
  });

  it('lists every call that could explain the gap when no one stands out', () => {
    // One side of the rectangle 10 ft short: either long side could be the wrong one.
    const p = parseDescription(RECTANGLE.replace('S 0°00\'00" E 132.00 ft', 'S 0°00\'00" E 122.00 ft'));
    const f = findFaults(p.calls);
    expect(f.mostLikely).toBeNull();
    const lengths = f.suspects.filter((s) => s.kind === 'length').map((s) => [s.index, Math.round((s.fixed as LineCall).distanceFt * 1e6) / 1e6]);
    expect(lengths).toEqual(expect.arrayContaining([[0, 122], [2, 132]]));
    expect(f.closingAzimuthDeg).toBeCloseTo(180, 9);
    expect(f.closingDistanceFt).toBeCloseTo(10, 9);
  });

  it('finds nothing in a description that closes', () => {
    const p = parseDescription(FIVE_SIDED);
    expect(findFaults(p.calls).suspects).toEqual([]);
  });
});

describe('shapes', () => {
  it('a rectangle walks the same as the same lot typed as calls', () => {
    const made = rectangleCalls({ frontageFt: 66, depthFt: 132, frontBearingDeg: 90, start: 'front-left' });
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    // Front on the south, running east: the lot lies to the north. Typed from the front left (south-west) corner, clockwise is
    // N 132, E 66, S 132, W 66; the shape walks the other way round: E 66, N 132, W 66, S 132.
    const shape = walkCalls(made.calls);
    expectPoints(shape.points, [[0, 0], [66, 0], [66, 132], [0, 132], [0, 0]], 9);
    const typed = walkCalls(parseDescription('East 66 ft; North 132 ft; West 66 ft; South 132 ft').calls);
    expectPoints(shape.points, typed.points, 9);
    expect(shape.areaSqFt).toBeCloseTo(typed.areaSqFt, 9);
    expect(shape.areaSqFt).toBeCloseTo(8712, 6);
    expect(made.calls.map((c) => c.bearing.text)).toEqual(['East', 'North', 'West', 'South']);
  });

  it('a rectangle from the front right corner, on a slant', () => {
    const made = rectangleCalls({ frontageFt: 50, depthFt: 120, frontBearingDeg: 120, start: 'front-right' });
    if (!made.ok) throw new Error('not made');
    expect(made.calls.map((c) => [c.bearing.azimuthDeg, c.distanceFt])).toEqual([
      [30, 120],
      [300, 50],
      [210, 120],
      [120, 50],
    ]);
    expect(walkCalls(made.calls).areaSqFt).toBeCloseTo(6000, 9);
  });

  it('a four-sided lot with a square front corner and a slanted back', () => {
    // Front 100 east, left side 150 north at 90°, back runs to a right side of 180: the back right corner is at (100, 180).
    const back = Math.hypot(100, 30);
    const made = fourSidedCalls({ frontFt: 100, rightFt: 180, backFt: back, leftFt: 150, frontLeftAngleDeg: 90, frontBearingDeg: 90, start: 'front-left' });
    if (!made.ok) throw new Error('not made');
    const t = walkCalls(made.calls);
    expectPoints(t.points, [[0, 0], [100, 0], [100, 180], [0, 150], [0, 0]], 9);
    expect(t.areaSqFt).toBeCloseTo(100 * 165, 9);
  });

  it('a four-sided lot with no square corner', () => {
    // Corners (0,0), (90,0), (110,140), (-20,120) in the lot's own frame, front running due east.
    const d = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const angle = (Math.atan2(120, -20) * 180) / Math.PI;
    const made = fourSidedCalls({
      frontFt: 90,
      rightFt: d([90, 0], [110, 140]),
      backFt: d([110, 140], [-20, 120]),
      leftFt: d([-20, 120], [0, 0]),
      frontLeftAngleDeg: angle,
      frontBearingDeg: 90,
      start: 'front-left',
    });
    if (!made.ok) throw new Error('not made');
    expectPoints(walkCalls(made.calls).points, [[0, 0], [90, 0], [110, 140], [-20, 120], [0, 0]], 9);
  });

  it('refuses sides that cannot meet, and angles out of range', () => {
    expect(fourSidedCalls({ frontFt: 100, rightFt: 10, backFt: 10, leftFt: 100, frontLeftAngleDeg: 90, frontBearingDeg: 90, start: 'front-left' })).toEqual({
      ok: false,
      reason: 'sides-do-not-meet',
    });
    expect(fourSidedCalls({ frontFt: 100, rightFt: 100, backFt: 100, leftFt: 100, frontLeftAngleDeg: 180, frontBearingDeg: 90, start: 'front-left' })).toEqual({
      ok: false,
      reason: 'angle-out-of-range',
    });
    expect(rectangleCalls({ frontageFt: 0, depthFt: 100, frontBearingDeg: 0, start: 'front-left' })).toEqual({ ok: false, reason: 'not-positive' });
  });
});
