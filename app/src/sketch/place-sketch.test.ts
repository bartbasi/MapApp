// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A saved sketch placed on the ground and turned into map features, checked
// against Vincenty's direct formula (test-geodesic.ts).

import { describe, expect, it } from 'vitest';
import { groundDistanceM, type LngLatPair } from '../geo/ground';
import { parseDescription } from './parse-description';
import { placeSketch, type PlacedSketch } from './place-sketch';
import { DEFAULT_OPTIONS, type GroundPoint, type SavedSketch } from './saved-sketch';
import { sketchFeatures } from './sketch-features';
import { vincentyDirect, vincentyInverse } from './test-geodesic';

const FT = 0.3048;
const A: LngLatPair = [-88.2434, 40.1164];
const NBSP = ' ';

const CURVED =
  "Commencing at the SW corner of Lot 7; thence North 20.00 feet to the point of beginning; thence N 0°00'00\" E 150.00 ft; N 90°00'00\" E 100.00 ft; " +
  "S 0°00'00\" E 150.00 ft; thence along a curve to the right having a radius of 100.00 feet and a central angle of 60°00'00\", the chord of which bears S 90°00'00\" W, 100.00 feet";

const gps = (at: LngLatPair, accuracyM: number): GroundPoint => ({ lng: at[0], lat: at[1], accuracyM, source: 'gps', time: '2026-12-03T15:05:00Z' });

function sketch(text: string, second: SavedSketch['placement'] extends infer P ? (P extends { second: infer S } ? S : never) : never = null): SavedSketch {
  const p = parseDescription(text);
  return {
    format: 'mapapp-sketch',
    version: 1,
    id: 'x',
    name: 'Lot 7 test',
    createdAt: '2026-12-03T15:04:05Z',
    updatedAt: '2026-12-03T15:04:05Z',
    source: { kind: 'description', text, calls: p.calls, ties: p.ties },
    placement: { anchor: { corner: 0, at: gps(A, 3) }, second, aim: null, rotationDeg: 0 },
    options: { ...DEFAULT_OPTIONS },
  };
}

function placed(s: SavedSketch): PlacedSketch {
  const r = placeSketch(s);
  if (!r.ok) throw new Error(r.problem);
  return r.placed;
}

const at = (azDeg: number, ft: number) => vincentyDirect(A, azDeg, ft * FT);

describe('placing a described lot with one anchor', () => {
  const s = placed(sketch(CURVED));

  it('puts each corner at its distance and direction from the anchor, north taken as true', () => {
    expect(s.corners[0]).toEqual(A);
    expect(groundDistanceM(s.corners[1]!, at(0, 150))).toBeLessThan(1e-6);
    expect(groundDistanceM(s.corners[2]!, at((Math.atan2(100, 150) * 180) / Math.PI, Math.hypot(100, 150)))).toBeLessThan(1e-6);
    expect(groundDistanceM(s.corners[3]!, at(90, 100))).toBeLessThan(1e-6);
    expect(s.rotationDeg).toBe(0);
    expect(s.scale).toBe(1);
  });

  it('draws a closed outline with the curve, the tie line, the area and the closure', () => {
    expect(s.closed).toBe(true);
    expect(s.outline[0]).toEqual(s.outline[s.outline.length - 1]);
    expect(s.gap).toBeNull();
    expect(s.sides.map((x) => Math.round(x.lengthFt * 100) / 100)).toEqual([150, 100, 150, 104.72]);
    expect(s.sides.map((x) => x.curve)).toEqual([false, false, false, true]);
    expect(s.sides[3]!.points.length).toBe(31);
    // The middle of the arc is 13.40 ft south of the chord's middle.
    const mid = s.sides[3]!.points[15]!;
    expect(groundDistanceM(mid, at((Math.atan2(50, -13.3975) * 180) / Math.PI, Math.hypot(50, 13.3975)))).toBeLessThan(0.001);
    expect(s.tieLine).toHaveLength(2);
    expect(groundDistanceM(s.tieLine![0]!, at(180, 20))).toBeLessThan(1e-6);
    expect(s.areaSqFt).toBeCloseTo(15905.8611, 3);
    expect(s.verdict).toBe('closes-well');
    expect(s.marks).toEqual([{ at: A, role: 'anchor' }]);
  });

  it('gives how far off each corner may be', () => {
    // 3 m is 9.84 ft; 1 degree at the far corner (180.3 ft) is 3.15 ft: 10.33, rounded up.
    expect(s.uncertainty.perCornerFt).toEqual([10, 11, 11, 10]);
    expect(s.uncertainty.largestAt).toBe(2);
  });
});

describe('placing with a second point', () => {
  const deedAz = (Math.atan2(100, 150) * 180) / Math.PI;
  const deedFt = Math.hypot(100, 150);
  const B = at(deedAz + 3, deedFt - 0.5);
  const second = { corner: 2, at: gps(B, 3) };

  it('turns the figure to the second point without stretching it', () => {
    const s = placed(sketch(CURVED, second));
    expect(s.rotationDeg).toBeCloseTo(3, 8);
    expect(s.fit?.mismatchFt).toBeCloseTo(-0.5, 6);
    expect(vincentyInverse(A, s.corners[2]!).azimuthDeg).toBeCloseTo(vincentyInverse(A, B).azimuthDeg, 8);
    expect(vincentyInverse(A, s.corners[2]!).distanceM / FT).toBeCloseTo(deedFt, 6);
    expect(s.marks.map((m) => m.role)).toEqual(['anchor', 'second']);
    expect(s.uncertainty.secondPointHelps).toBe(false);
  });

  it('stretches only when asked', () => {
    const k = sketch(CURVED, second);
    k.options.scaleToSecond = true;
    const s = placed(k);
    expect(groundDistanceM(s.corners[2]!, B)).toBeLessThan(1e-6);
    expect(s.scale).toBeCloseTo((deedFt - 0.5) / deedFt, 9);
    expect(s.sides[0]!.lengthFt).toBeCloseTo(150 * s.scale, 9);
  });

  it('anchors at the commencement point', () => {
    const k = sketch(CURVED);
    k.placement!.anchor.corner = 'commencement';
    const s = placed(k);
    expect(groundDistanceM(s.corners[0]!, at(0, 20))).toBeLessThan(1e-6);
    expect(s.tieLine![0]).toEqual(A);
  });
});

describe('a description that does not close', () => {
  const WRONG = "N 83°39'35\" E 181.11 ft; N 12°05'41\" E 143.18 ft; S 59°44'37\" W 138.92 ft; S 45°00'00\" W 155.56 ft; S 9°27'44\" E 121.66 ft";

  it('is drawn as written with its gap shown', () => {
    const s = placed(sketch(WRONG));
    expect(s.closed).toBe(false);
    expect(s.verdict).toBe('does-not-close');
    expect(s.gap).not.toBeNull();
    expect(s.gap![1]).toEqual(A);
    expect(groundDistanceM(s.gap![0], s.gap![1]) / FT).toBeCloseTo(s.closure!.gapFt, 3);
    expect(s.outline).toHaveLength(6);
  });

  it('is drawn closed when the adjusted figure is chosen, keeping the as-written closure', () => {
    const k = sketch(WRONG);
    k.options.figure = 'adjusted';
    const s = placed(k);
    expect(s.figure).toBe('adjusted');
    expect(s.closed).toBe(true);
    expect(s.gap).toBeNull();
    expect(s.verdict).toBe('does-not-close');
    expect(s.closure!.gapFt).toBeGreaterThan(100);
  });
});

describe('shapes and aliquot parts', () => {
  it('places a rectangle from its front right corner', () => {
    const k = sketch(CURVED);
    k.source = { kind: 'rectangle', rectangle: { frontageFt: 66, depthFt: 132, frontBearingDeg: 90, start: 'front-right' } };
    const s = placed(k);
    // From the front right (south-east) corner: north 132, west 66, south 132, east 66.
    expect(groundDistanceM(s.corners[1]!, at(0, 132))).toBeLessThan(1e-6);
    expect(groundDistanceM(s.corners[2]!, at(360 - (Math.atan2(66, 132) * 180) / Math.PI, Math.hypot(66, 132)))).toBeLessThan(1e-6);
    expect(s.closure).toBeNull();
    expect(s.areaSqFt).toBeCloseTo(8712, 6);
  });

  it('draws an aliquot part from its section corners, as good as the worst corner', () => {
    const SW = A;
    const g = (x: number, y: number): GroundPoint => gps(x === 0 && y === 0 ? SW : vincentyDirect(SW, (Math.atan2(x, y) * 180) / Math.PI, Math.hypot(x, y) * FT), 4);
    const k = sketch(CURVED);
    k.placement = null;
    k.source = {
      kind: 'aliquot',
      text: 'NW 1/4 of the SE 1/4',
      steps: [{ kind: 'quarter', which: 'se' }, { kind: 'quarter', which: 'nw' }],
      outer: [],
      corners: { ne: g(5280, 5280), nw: g(0, 5280), sw: g(0, 0), se: { ...g(5280, 0), accuracyM: 9 } },
    };
    const s = placed(k);
    expect(s.figure).toBe('aliquot');
    expect(s.outline).toHaveLength(5);
    expect(s.areaSqFt / 43560).toBeCloseTo(40, 3);
    expect(s.marks.map((m) => m.role)).toEqual(['section-corner', 'section-corner', 'section-corner', 'section-corner']);
    expect(s.uncertainty.largestFt).toBe(30);
  });

  it('refuses a sketch that is not placed yet', () => {
    const k = sketch(CURVED);
    k.placement = null;
    expect(placeSketch(k)).toEqual({ ok: false, problem: 'not-placed' });
  });
});

describe('map features', () => {
  it('has the outline, corners, side labels in feet, the title and the marks', () => {
    const f = sketchFeatures(placed(sketch(CURVED)));
    const parts = f.features.map((x) => x.properties.part);
    expect(parts.filter((p) => p === 'outline')).toHaveLength(1);
    expect(parts.filter((p) => p === 'tie')).toHaveLength(1);
    expect(parts.filter((p) => p === 'gap')).toHaveLength(0);
    expect(parts.filter((p) => p === 'corner')).toHaveLength(4);
    const labels = f.features.filter((x) => x.properties.part === 'label').map((x) => x.properties.text);
    expect(labels).toEqual([`150${NBSP}ft`, `100${NBSP}ft`, `150${NBSP}ft`, `105${NBSP}ft`]);
    const title = f.features.find((x) => x.properties.part === 'title');
    expect(title?.properties.text).toBe('Sketch: Lot 7 test');
    expect(f.features.filter((x) => x.properties.part === 'mark').map((x) => x.properties.role)).toEqual(['anchor']);
    // A 100 ft side holds its 68 px label from log2(68 × 40,075,017 × cos 40.1° / (512 × 30.48)) = zoom 17.03.
    const label100 = f.features.find((x) => x.properties.text === `100${NBSP}ft`);
    expect(label100?.properties.minzoom).toBe(17);
  });

  it('shows the gap of a description that does not close', () => {
    const k = sketch("N 0 E 100 ft; East 100 ft; South 90 ft; West 100 ft");
    const f = sketchFeatures(placed(k));
    expect(f.features.filter((x) => x.properties.part === 'gap')).toHaveLength(1);
  });

  it('is empty with nothing to draw', () => {
    expect(sketchFeatures(null).features).toEqual([]);
  });
});

describe('a direction set on the ground', () => {
  // A 66 by 132 ft lot from its front left corner, with no bearing typed: the front line is pointed at a spot on the ground.
  function lot(): SavedSketch {
    const k = sketch(CURVED);
    k.source = { kind: 'rectangle', rectangle: { frontageFt: 66, depthFt: 132, frontBearingDeg: null, start: 'front-left' } };
    return k;
  }

  it('needs an aim or a second corner before it can be drawn', () => {
    expect(placeSketch(lot())).toEqual({ ok: false, problem: 'direction-not-set' });
  });

  it('turns the front line toward the spot pointed at, whatever its distance, and never changes the size', () => {
    const k = lot();
    // The front right corner is corner 1. The spot is 40 ft away, bearing 75 degrees: the front runs that way for its full 66 ft.
    k.placement!.aim = { toward: 1, at: { ...gps(at(75, 40), 3) } };
    const s = placed(k);
    expect(s.aimFit).not.toBeNull();
    expect(s.fit).toBeNull();
    expect(s.rotationDeg).toBeCloseTo(75 - 0, 6);
    expect(groundDistanceM(s.corners[1]!, at(75, 66))).toBeLessThan(1e-6);
    expect(s.scale).toBe(1);
    expect(s.marks.map((m) => m.role)).toEqual(['anchor', 'aim']);
    // The turn is only as good as the two points 40 ft apart: atan(hypot(3, 3) m / 40 ft) = atan(13.92 / 40) = 19.19 degrees.
    expect(s.uncertainty.turnDeg).toBeCloseTo(19.19, 2);
  });

  it('lets a second corner win over an aim', () => {
    const k = lot();
    k.placement!.aim = { toward: 1, at: gps(at(75, 40), 3) };
    k.placement!.second = { corner: 2, at: gps(at(90 - (Math.atan2(132, 66) * 180) / Math.PI + 10, Math.hypot(66, 132)), 3) };
    const s = placed(k);
    expect(s.aimFit).toBeNull();
    expect(s.fit).not.toBeNull();
    expect(s.marks.map((m) => m.role)).toEqual(['anchor', 'second']);
  });

  it('refuses a spot pointed at on the corner itself', () => {
    const k = lot();
    k.placement!.aim = { toward: 1, at: gps(A, 3) };
    expect(placeSketch(k)).toEqual({ ok: false, problem: 'aim-on-anchor' });
  });

  it('turns a description by an aim along its first line', () => {
    const k = sketch(CURVED);
    // Line 1 runs north 150 ft from corner 1 to corner 2. Point it at 10 degrees east of north.
    k.placement!.aim = { toward: 1, at: gps(at(10, 100), 2) };
    const s = placed(k);
    expect(s.rotationDeg).toBeCloseTo(10, 6);
    expect(groundDistanceM(s.corners[1]!, at(10, 150))).toBeLessThan(1e-6);
  });
});
