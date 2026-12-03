// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Expected lengths and areas are the geodesic and exact-box values from
// geo/ground.test.ts, computed apart from this code.

import { describe, expect, it } from 'vitest';
import type { LngLatPair } from '../geo/ground';
import { LocalFrame } from '../parcels/local-frame';
import { EMPTY_PATH, addPoint, areaM2, canClose, closeShape, legsM, selfCrossing, totalM, undo, type MeasurePath } from './measure-path';
import { legLabel, measureFeatures } from './measure-features';
import { measureView } from './measure-view';
import { NO_TARGETS, SNAP_MAX_M, SNAP_MIN_M, cornerReachM, snapPoint, snapRadiusM, type SnapTargets } from './snap';

const pt = (lng: number, lat: number) => ({ at: [lng, lat] as LngLatPair, snap: null, gps: null });
const pathOf = (...pts: [number, number][]): MeasurePath => pts.reduce((p, [lng, lat]) => addPoint(p, pt(lng, lat)), EMPTY_PATH);

describe('the measuring path', () => {
  const box = pathOf([-88.955, 39.845], [-88.954, 39.845], [-88.954, 39.846], [-88.955, 39.846]);

  it('gives each leg and the total on the ground', () => {
    const legs = legsM(box);
    expect(legs).toHaveLength(3);
    expect(legs[0]).toBeCloseTo(85.5866, 3);
    expect(legs[2]).toBeCloseTo(85.5866, 1);
    expect(totalM(box)).toBeCloseTo(85.5866 * 2 + 111.0317, 1);
  });

  it('closes into a shape with an area, and the closing leg counts', () => {
    expect(areaM2(box)).toBeNull();
    expect(canClose(box)).toBe(true);
    const shape = closeShape(box);
    expect(legsM(shape)).toHaveLength(4);
    expect(legsM(shape)[3]).toBeCloseTo(111.0317, 3);
    expect(areaM2(shape)).toBeCloseTo(9502.756, 1);
    // A known area to within 1 percent is the step check; this is within 0.001 percent.
    expect(Math.abs(areaM2(shape)! - 9502.756) / 9502.756).toBeLessThan(1e-5);
  });

  it('needs three points to close', () => {
    const two = pathOf([-88.955, 39.845], [-88.954, 39.845]);
    expect(canClose(two)).toBe(false);
    expect(closeShape(two)).toBe(two);
  });

  it('undoes the close first, then the points one by one', () => {
    const shape = closeShape(box);
    expect(undo(shape)).toEqual(box);
    expect(undo(box).points).toHaveLength(3);
    expect(undo(EMPTY_PATH)).toEqual(EMPTY_PATH);
  });

  it('adds nothing for the same spot twice, or to a closed shape', () => {
    expect(addPoint(box, pt(-88.955, 39.846))).toBe(box);
    const shape = closeShape(box);
    expect(addPoint(shape, pt(-88.95, 39.84))).toBe(shape);
  });

  it('gives no area for a shape that crosses itself', () => {
    const bow = closeShape(pathOf([-88.955, 39.845], [-88.954, 39.846], [-88.954, 39.845], [-88.955, 39.846]));
    expect(selfCrossing(bow)).toBe(true);
    expect(areaM2(bow)).toBeNull();
    expect(selfCrossing(closeShape(box))).toBe(false);
  });
});

describe('snapping', () => {
  const f = new LocalFrame(-88.955, 39.845);
  const at = (x: number, y: number): LngLatPair => f.toLngLat(x, y);
  const targets: SnapTargets = {
    corners: [at(3, 3)],
    lines: [[at(-50, 0), at(50, 0)]],
  };

  it('takes a corner within reach over a nearer line', () => {
    const s = snapPoint(at(2, 1), targets, 5)!;
    expect(s.kind).toBe('corner');
    expect(s.distanceM).toBeCloseTo(Math.hypot(1, 2), 6);
    expect(s.at).toEqual(at(3, 3));
  });

  it('takes the nearest point of a line when no corner is in reach', () => {
    const s = snapPoint(at(-20, 1.5), targets, 5)!;
    expect(s.kind).toBe('line');
    expect(s.distanceM).toBeCloseTo(1.5, 6);
    const [x, y] = f.toLocal(...s.at);
    expect(x).toBeCloseTo(-20, 6);
    expect(y).toBeCloseTo(0, 6);
  });

  it('reaches a corner 1.5 times as far as a line, and at least 1 m', () => {
    expect(cornerReachM(5)).toBeCloseTo(7.5, 9);
    expect(cornerReachM(0.5)).toBe(1);
    expect(cornerReachM(0.6)).toBe(1);
    expect(cornerReachM(2)).toBeCloseTo(3, 9);
  });

  it('F5: a point 2 ft from a corner at the closest zoom takes the corner, not the line beside it', () => {
    // The tester's case: the line's reach is at its floor of 0.5 m; the point is 0.61 m (2 ft) from the
    // corner along one line and 0.03 m off that line.
    const lot: SnapTargets = { corners: [at(0, 0)], lines: [[at(0, 0), at(31, 0)], [at(0, 0), at(0, 15)]] };
    const s = snapPoint(at(0.61, 0.03), lot, SNAP_MIN_M)!;
    expect(s.kind).toBe('corner');
    expect(s.at).toEqual(at(0, 0));
    // 1.2 m away the corner is out of its reach of 1 m: the line is taken.
    expect(snapPoint(at(1.2, 0.03), lot, SNAP_MIN_M)!.kind).toBe('line');
  });

  it('takes a corner at 7 m with a line reach of 5 m, but not at 8 m', () => {
    const lot: SnapTargets = { corners: [at(0, 0)], lines: [[at(0, 0), at(50, 0)]] };
    expect(snapPoint(at(7, 0.5), lot, 5)!.kind).toBe('corner');
    const far = snapPoint(at(8, 0.5), lot, 5)!;
    expect(far.kind).toBe('line');
    expect(far.distanceM).toBeCloseTo(0.5, 6);
  });

  it('leaves a point alone with nothing in reach', () => {
    expect(snapPoint(at(-20, 6), targets, 5)).toBeNull();
    expect(snapPoint(at(0, 0), NO_TARGETS, 5)).toBeNull();
  });

  it('reaches about a fingertip on screen, within ground limits', () => {
    expect(snapRadiusM(0.1)).toBeCloseTo(2.4, 9);
    expect(snapRadiusM(0.001)).toBe(SNAP_MIN_M);
    expect(snapRadiusM(5)).toBe(SNAP_MAX_M);
  });
});

describe('the measuring words and map features', () => {
  const plain = (s: string | null) => (s ?? '').replace(/ /g, ' ');
  const box = pathOf([-88.955, 39.845], [-88.954, 39.845], [-88.954, 39.846], [-88.955, 39.846]);

  it('says what to do first, then the total and each leg', () => {
    expect(measureView(EMPTY_PATH, null, null).headline).toMatch(/^Move the map/);
    const v = measureView(box, [-88.955, 39.8455], null);
    expect(plain(v.headline)).toBe('Total 926 ft (282 m)');
    expect(v.legs.map(plain)).toEqual(['1. 281 ft (86 m)', '2. 364 ft (111 m)', '3. 281 ft (86 m)']);
    expect(plain(v.next)).toBe('To the cross: 182 ft (56 m)');
    expect(v.area).toBeNull();
  });

  it('gives the area of a closed shape, and the perimeter', () => {
    const v = measureView(closeShape(box), null, null);
    expect(plain(v.headline)).toBe('Perimeter 1,290 ft (393 m)');
    expect(plain(v.area)).toBe('Area 2.35 acres');
    expect(v.next).toBeNull();
  });

  it('says where a point snaps and where the path starts', () => {
    const gpsStart = addPoint(EMPTY_PATH, { at: [-88.955, 39.845], snap: null, gps: { accuracyM: 4 } });
    const v = measureView(gpsStart, [-88.955, 39.8451], 'corner');
    expect(v.snap).toBe('The next point will snap to a property corner.');
    expect(plain(v.gps)).toBe('Starts at your position. GPS accurate to about 13 ft (4 m).');
    const snapped = addPoint(gpsStart, { at: [-88.954, 39.845], snap: 'line', gps: null });
    expect(measureView(snapped, null, null).snap).toBe('The last point snapped to a property line.');
  });

  it('draws the shape, the legs, the points and the next leg', () => {
    const open = measureFeatures(box, [-88.955, 39.8455], null).features.map((f) => f.properties.part);
    expect(open).toEqual(['path', 'preview', 'leg', 'leg', 'leg', 'vertex', 'vertex', 'vertex', 'vertex']);
    const shut = measureFeatures(closeShape(box), [-88.955, 39.8455], { at: [-88.955, 39.845], kind: 'corner' }).features.map((f) => f.properties.part);
    expect(shut).toEqual(['fill', 'path', 'leg', 'leg', 'leg', 'leg', 'vertex', 'vertex', 'vertex', 'vertex']);
    expect(plain(legLabel(402.336))).toBe('1,320 ft');
  });
});
