// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every description here is made up for the test. None is a real deed.

import { describe, expect, it } from 'vitest';
import type { CurveCall, LineCall } from './calls';
import { parseDescription } from './parse-description';

/** [text, azimuth in degrees, distance in feet, the distance had no unit]. */
type Row = [string, number, number, boolean?];

const dms = (d: number, m = 0, s = 0) => d + m / 60 + s / 3600;

function expectLine(text: string, az: number, ft: number, assumed = false): void {
  const p = parseDescription(text);
  expect(p.unreadable, text).toEqual([]);
  expect(p.calls, text).toHaveLength(1);
  const c = p.calls[0] as LineCall;
  expect(c.kind, text).toBe('line');
  expect(c.bearing.azimuthDeg, text).toBeCloseTo(az, 9);
  expect(c.distanceFt, text).toBeCloseTo(ft, 9);
  expect(c.notes.some((n) => n.kind === 'assumed-feet'), text).toBe(assumed);
}

describe('quadrant bearings with degree, minute and second marks', () => {
  const rows: Row[] = [
    [`N 89°30'15" E 150.00'`, dms(89, 30, 15), 150],
    [`S 0°15'00" W 132.00 ft`, 180 + dms(0, 15), 132],
    [`N 45°00' E 100 feet`, 45, 100],
    [`S 89°59'59" E 66.00 feet`, 180 - dms(89, 59, 59), 66],
    [`N 0°15' W 132.5 ft`, 359.75, 132.5],
    [`S 12°34'56" W 210.25'`, 180 + dms(12, 34, 56), 210.25],
    [`N 89° 30' 15" E 150.00 feet`, dms(89, 30, 15), 150],
    [`N.89°30'15"E. 150.00 ft.`, dms(89, 30, 15), 150],
    [`N 89º30′15″ E 150`, dms(89, 30, 15), 150, true],
    [`S 45°E 100 ft`, 135, 100],
    [`N 89°30.5' E 100 ft`, 89 + 30.5 / 60, 100],
    [`N 1°02'03.5" W 1,320.00 feet`, 360 - dms(1, 2, 3.5), 1320],
    [`S 33°20'10" E 99.99 ft`, 180 - dms(33, 20, 10), 99.99],
    [`N 89°30'15'' E 150.00 ft`, dms(89, 30, 15), 150],
    [`S 90°00'00" W 50.00 ft`, 270, 50],
    [`N 0°00'00" E 10 ft`, 0, 10],
    [`N 89°30 E 150 ft`, 89.5, 150],
  ];
  it.each(rows)('%s', (text, az, ft, assumed) => expectLine(text, az, ft, assumed));
});

describe('quadrant bearings with dashes', () => {
  const rows: Row[] = [
    ['N89-30-15E 150', dms(89, 30, 15), 150, true],
    ['N 89-30-15 E 150.00 ft', dms(89, 30, 15), 150],
    ['S0-15-00W 132', 180.25, 132, true],
    ['S 45-00 E 100 ft', 135, 100],
    ['N 12-05-41 E 143.18 ft', dms(12, 5, 41), 143.18],
    ['N 59-44-37 W 138.92 ft', 360 - dms(59, 44, 37), 138.92],
    ["S45-00-00W 155.56'", 225, 155.56],
    ['S 9-27-44 E 121.66 feet', 180 - dms(9, 27, 44), 121.66],
    ['N 0–15–00 W 66 ft', 359.75, 66],
    ['S 89—59—59 E 66 ft', 180 - dms(89, 59, 59), 66],
    ['N 1-2-3 E 10 ft', dms(1, 2, 3), 10],
    ['S 33-20-10 W 25.5 ft', 180 + dms(33, 20, 10), 25.5],
    ['N 45-30 W 75 ft', 314.5, 75],
    ['S 60-00-30 E 40.25 ft', 180 - dms(60, 0, 30), 40.25],
    ['N 85-10-05 E 300.00 ft', dms(85, 10, 5), 300],
  ];
  it.each(rows)('%s', (text, az, ft, assumed) => expectLine(text, az, ft, assumed));
});

describe('quadrant bearings with spaces', () => {
  const rows: Row[] = [
    ['N 89 30 15 E 150 ft', dms(89, 30, 15), 150],
    ['S 0 15 W 132 ft', 180.25, 132],
    ['N 45 00 00 E 100 ft', 45, 100],
    ['S 89 59 59 E 66 ft', 180 - dms(89, 59, 59), 66],
    ['N 0 15 W 132.5 ft', 359.75, 132.5],
    ['S 12 34 56 W 210.25 ft', 180 + dms(12, 34, 56), 210.25],
    ['N 12 05 41 E 143.18 ft', dms(12, 5, 41), 143.18],
    ['N 59 44 37 W 138.92 ft', 360 - dms(59, 44, 37), 138.92],
    ['S 45 00 00 W 155.56 ft', 225, 155.56],
    ['S 9 27 44 E 121.66 ft', 180 - dms(9, 27, 44), 121.66],
    ['N 1 2 3 E 10 ft', dms(1, 2, 3), 10],
    ['S 33 20 10 E 99.99 ft', 180 - dms(33, 20, 10), 99.99],
    ['N 85 10 05 E 300', dms(85, 10, 5), 300, true],
    ['S 60 0 30 E 40.25 ft', 180 - dms(60, 0, 30), 40.25],
    ['N 45 30 W 75 ft', 314.5, 75],
  ];
  it.each(rows)('%s', (text, az, ft, assumed) => expectLine(text, az, ft, assumed));
});

describe('quadrant bearings written together', () => {
  const rows: Row[] = [
    ['S45E 100', 135, 100, true],
    ["N45W100'", 315, 100],
    ['N89.5E 150', 89.5, 150, true],
    ['S0.25W 132', 180.25, 132, true],
    ['N12.5E 10ft', 12.5, 10],
    ['S89.99E66ft', 90.01, 66],
    ['N30E 25', 30, 25, true],
    ['S60W 40.5', 240, 40.5, true],
    ['N0E 100', 0, 100, true],
    ['S0E 100', 180, 100, true],
    ['N90W 50', 270, 50, true],
    ['N90E 50', 90, 50, true],
    ['S10.75E 12', 169.25, 12, true],
    ['N7W 8', 353, 8, true],
    ["S88E 70.7'", 92, 70.7],
  ];
  it.each(rows)('%s', (text, az, ft, assumed) => expectLine(text, az, ft, assumed));
});

describe('quadrant bearings in words', () => {
  const rows: Row[] = [
    ['North 89 degrees 30 minutes East, a distance of 150.00 feet', 89.5, 150],
    ['South 0 degrees 15 minutes 00 seconds West 132.00 feet', 180.25, 132],
    ['thence North 45 degrees East 100 feet', 45, 100],
    ['N 89 deg 30 min 15 sec E 150 ft', dms(89, 30, 15), 150],
    ['N. 89 deg. 30 min. E. 150 ft.', 89.5, 150],
    ['South 89 degrees 59 minutes 59 seconds East 66.00 feet', 180 - dms(89, 59, 59), 66],
    ['North 0 degrees 15 minutes West 132.5 feet', 359.75, 132.5],
    ['South 12 degrees 34 minutes 56 seconds West 210.25 feet', 180 + dms(12, 34, 56), 210.25],
    ['north 12 degrees 05 minutes 41 seconds east 143.18 feet', dms(12, 5, 41), 143.18],
    ['NORTH 59 DEGREES 44 MINUTES 37 SECONDS WEST 138.92 FEET', 360 - dms(59, 44, 37), 138.92],
    ['South 45 degrees 00 minutes West, 155.56 feet', 225, 155.56],
    ['South 9 degrees 27 minutes 44 seconds East a distance of 121.66 feet to an iron pin', 180 - dms(9, 27, 44), 121.66],
    ['North 1 degree 2 minutes 3 seconds East 10 feet', dms(1, 2, 3), 10],
    ['South 33 degrees 20 minutes 10 seconds East 99.99 feet', 180 - dms(33, 20, 10), 99.99],
    [`N 85 degrees 10' 05" E 300.00 feet`, dms(85, 10, 5), 300],
    [`North 89°30' East 150 feet`, 89.5, 150],
  ];
  it.each(rows)('%s', (text, az, ft, assumed) => expectLine(text, az, ft, assumed));
});

describe('due directions', () => {
  const rows: Row[] = [
    ['North 150 feet', 0, 150],
    ['thence due east 66 feet', 90, 66],
    ['thence South 132.00 feet', 180, 132],
    ['thence West 66 ft', 270, 66],
    ['N 100 ft', 0, 100],
    ["S 100'", 180, 100],
    ['E 50 ft', 90, 50],
    ['W 50 ft', 270, 50],
    ['Due North 200.00 feet', 0, 200],
    ['thence North along the West line of Lot 5, 132.00 feet', 0, 132],
    ['thence East 66.00 feet to the West line of Main Street', 90, 66],
    ['thence South, 40 rods', 180, 660],
    ['thence West 10 chains', 270, 660],
    ['thence due South 1 chain 50 links', 180, 99],
    ['thence North a distance of 132 feet to the south line of the alley', 0, 132],
    ["thence East along the north line of Smith's Addition 66 feet", 90, 66],
    ['thence South 150 feet to the centerline of County Road 1500 N', 180, 150],
  ];
  it.each(rows)('%s', (text, az, ft, assumed) => expectLine(text, az, ft, assumed));
});

describe('azimuths', () => {
  const rows: Row[] = [
    ['az 271.5 100 ft', 271.5, 100],
    ["azimuth 271°30' 100 ft", 271.5, 100],
    ["271°30' 100 ft", 271.5, 100],
    ['Az 90 66 ft', 90, 66],
    ['AZ 0.5 10 ft', 0.5, 10],
    [`az 359°59'59" 10 ft`, dms(359, 59, 59), 10],
    [`azimuth of 45°00'00" 100 ft`, 45, 100],
    ['az=180 50 ft', 180, 50],
    ['az: 135.25 20 ft', 135.25, 20],
    ['200° 12 ft', 200, 12],
    ['az 12-30-00 10 ft', 12.5, 10],
    ['az 300.256389 138.92 ft', 300.256389, 138.92],
    [`45°15'30" 100.00 feet`, dms(45, 15, 30), 100],
    ['az 0 25 ft', 0, 25],
    ['azimuth 89.999 1 ft', 89.999, 1],
  ];
  it.each(rows)('%s', (text, az, ft, assumed) => expectLine(text, az, ft, assumed));
});

describe('distances and units', () => {
  const rows: Row[] = [
    ['N 45 E 10 chains 25 links', 45, 676.5],
    [`N 45 E 150' 6"`, 45, 150.5],
    ['N 45 E 40 rods', 45, 660],
    ['N 45 E 30.48 m', 45, 100],
    ['N 45 E 2 ch', 45, 132],
    ['N 45 E 4 rd', 45, 66],
    ['N 45 E 100 lks', 45, 66],
    ['N 45 E 12 poles', 45, 198],
    ['N 45 E 3 perches', 45, 49.5],
    ['N 45 E 150 ft 6 in', 45, 150.5],
    [`N 45 E 12'6"`, 45, 12.5],
    ['N 45 E 150 1/2 feet', 45, 150.5],
    ['N 45 E 1,320.00 feet', 45, 1320],
    ['N 45 E 10 yards', 45, 30],
    ['N 45 E 4 rods 3 feet', 45, 69],
    ['N 45 E 100 meters', 45, 100 / 0.3048],
    ['N 45 E 150½ ft', 45, 150.5],
    [`N 45 E 150'-6"`, 45, 150.5],
    ['N 45 E 12 ch. 50 lks.', 45, 825],
  ];
  it.each(rows)('%s', (text, az, ft, assumed) => expectLine(text, az, ft, assumed));

  it('reads mixed units across the calls of one lot', () => {
    const p = parseDescription('N 0 E 2 chains; East 4 rods; S 0 E 132 feet; West 66 ft');
    expect(p.unreadable).toEqual([]);
    expect(p.calls.map((c) => (c as LineCall).distanceFt)).toEqual([132, 66, 132, 66]);
    expect(p.calls.map((c) => (c as LineCall).bearing.azimuthDeg)).toEqual([0, 90, 180, 270]);
  });
});

describe('cutting text into calls', () => {
  it('cuts at semicolons, new lines, thence, and at a second bearing', () => {
    const p = parseDescription('N 45 E 100, S 45 E 200\nS 45 W 100; thence N 45 W 200 ft');
    expect(p.calls.map((c) => (c as LineCall).bearing.azimuthDeg)).toEqual([45, 135, 225, 315]);
    expect(p.entries.map((e) => e.text)).toEqual(['N 45 E 100,', 'S 45 E 200', 'S 45 W 100', 'thence N 45 W 200 ft']);
    expect(p.entries[1]!.span).toEqual({ start: 12, end: 22 });
  });

  it('drops list numbers and plat line labels', () => {
    const p = parseDescription('1. N 45 E 100 ft\n2) S 45 E 200 ft\nL3 S 45 W 100 ft\nCourse 4: N 45 W 200 ft');
    expect(p.unreadable).toEqual([]);
    expect(p.calls.map((c) => (c as LineCall).distanceFt)).toEqual([100, 200, 100, 200]);
  });

  it('notes more or less, and shows the distance it left out', () => {
    const p = parseDescription('thence North 150 feet, more or less, to a point 10 feet west of the fence');
    expect((p.calls[0] as LineCall).distanceFt).toBe(150);
    expect(p.calls[0]!.notes).toEqual([{ kind: 'more-or-less' }, { kind: 'left-out', text: 'a point 10 feet west of the fence' }]);
  });
});

describe('text that cannot be read is reported where it is', () => {
  it('reports a general direction in the middle of a description, with its place', () => {
    const text = 'N 45 E 100 ft; thence Northerly 100 feet; S 45 E 50 ft';
    const p = parseDescription(text);
    expect(p.calls).toHaveLength(2);
    expect(p.unreadable).toHaveLength(1);
    const e = p.unreadable[0]!;
    expect(e.number).toBe(2);
    expect(e.problem).toEqual({ kind: 'vague-direction', word: 'Northerly' });
    expect(e.span).toEqual({ start: text.indexOf('thence'), end: text.indexOf('; S') });
    expect(e.text).toBe('thence Northerly 100 feet');
  });

  const cases: [string, unknown][] = [
    ['N 95 E 100', { kind: 'angle-over-90', text: 'N 95 E' }],
    [`N 45°75' E 100`, { kind: 'bad-minutes', text: `N 45°75' E` }],
    [`N 45°30'75" E 100`, { kind: 'bad-seconds', text: `N 45°30'75" E` }],
    ['az 400 100 ft', { kind: 'angle-over-360', text: 'az 400' }],
    ['N 45 30 15 100', { kind: 'bearing-incomplete', text: 'N 45 30 15' }],
    ['N 45 E', { kind: 'no-distance' }],
    ['thence along the creek to the road', { kind: 'no-bearing-or-distance' }],
    ['N 45 E 100 25', { kind: 'several-numbers', texts: ['100', '25'] }],
    ['thence turning an angle of 90° to the left 100 feet', { kind: 'turned-angle', text: '90°' }],
    ['thence Northeast 100 feet', { kind: 'vague-direction', word: 'Northeast' }],
    ['N 45 E 0 ft', { kind: 'zero-distance' }],
  ];
  it.each(cases)('%s', (text, problem) => {
    const p = parseDescription(text);
    expect(p.calls).toEqual([]);
    expect(p.unreadable).toHaveLength(1);
    expect(p.unreadable[0]!.problem).toEqual(problem);
    expect(p.unreadable[0]!.span).toEqual({ start: 0, end: text.length });
  });

  it('keeps a good call that follows a bad bearing on the same line', () => {
    const p = parseDescription('N 95 E 100, S 45 E 200');
    expect(p.entries.map((e) => e.problem?.kind ?? 'read')).toEqual(['angle-over-90', 'read']);
    expect(p.entries[0]!.span).toEqual({ start: 0, end: 11 });
    expect((p.calls[0] as LineCall).bearing.azimuthDeg).toBe(135);
  });

  it('reports a distance with no bearing after the first call', () => {
    const p = parseDescription('N 45 E 100 ft; 100 feet');
    expect(p.unreadable[0]!.problem).toEqual({ kind: 'no-bearing' });
    expect(p.unreadable[0]!.span).toEqual({ start: 15, end: 23 });
  });

  it('lists a preamble as text that is not a call', () => {
    const p = parseDescription('Beginning at the northwest corner of Lot 3 of Oak Grove; thence East 66 feet');
    expect(p.ignored).toEqual([{ span: { start: 0, end: 55 }, text: 'Beginning at the northwest corner of Lot 3 of Oak Grove' }]);
    expect(p.calls).toHaveLength(1);
  });
});

describe('curves', () => {
  it('reads radius, arc, chord bearing, chord length and turn', () => {
    const p = parseDescription(
      `thence along a curve to the right having a radius of 500.00 feet, an arc length of 100.00 feet, the chord of which bears N 45°00'00" E, 99.83 feet`,
    );
    expect(p.unreadable).toEqual([]);
    const c = p.calls[0] as CurveCall;
    expect(c.kind).toBe('curve');
    expect(c.radiusFt).toBe(500);
    expect(c.deltaDeg).toBeCloseTo((100 / 500) * (180 / Math.PI), 12);
    expect(c.turn).toBe('right');
    expect(c.chord.azimuthDeg).toBe(45);
    expect(c.notes).toEqual([]);
  });

  it('reads a plat curve table line with its turn', () => {
    const p = parseDescription(`C1 R=500.00 L=100.00 Δ=11°27'33" CB=N 45°00'00" E CH=99.83 Right`);
    const c = p.calls[0] as CurveCall;
    expect(c.kind).toBe('curve');
    expect(c.radiusFt).toBe(500);
    expect(c.deltaDeg).toBeCloseTo(dms(11, 27, 33), 12);
    expect(c.turn).toBe('right');
    expect(c.notes).toEqual([]);
  });

  it('draws a curve with no turn along its chord, and says so', () => {
    const p = parseDescription(`C1 R=500.00 L=100.00 Δ=11°27'33" CB=N 45°00'00" E CH=99.83`);
    const c = p.calls[0] as LineCall;
    expect(c.kind).toBe('line');
    expect(c.bearing.azimuthDeg).toBe(45);
    expect(c.distanceFt).toBe(99.83);
    expect(c.notes).toEqual([{ kind: 'curve-chord-only' }]);
  });

  it('draws a curve given only by its chord along the chord', () => {
    const p = parseDescription('thence along a curve, the chord of which bears N 45 E, 99.83 feet');
    expect(p.calls[0]).toMatchObject({ kind: 'line', distanceFt: 99.83, notes: [{ kind: 'curve-chord-only' }] });
  });

  it('continues a tangent curve from the line before it', () => {
    const p = parseDescription('N 0°00\'00" E 100 ft; thence along a curve to the right with a radius of 50 feet and an arc length of 78.54 feet');
    const c = p.calls[1] as CurveCall;
    const delta = (78.54 / 50) * (180 / Math.PI);
    expect(c.deltaDeg).toBeCloseTo(delta, 12);
    expect(c.chord.azimuthDeg).toBeCloseTo(delta / 2, 12);
    expect(c.chord.form).toBe('computed');
    expect(c.notes).toEqual([{ kind: 'curve-tangent' }]);
  });

  it('finds the turn from the concave side', () => {
    const p = parseDescription('thence along a curve concave to the northwest, radius 200 ft, central angle 30°, chord bears N 45° E, 103.53 ft');
    const c = p.calls[0] as CurveCall;
    expect(c.turn).toBe('left');
    expect(c.deltaDeg).toBe(30);
    expect(c.notes).toEqual([]);
  });

  it('says when the given figures disagree', () => {
    const p = parseDescription('thence along a curve to the left, radius 100 ft, delta 90°, arc 160 ft, chord bears N 45 E 141.42 ft');
    expect(p.calls[0]!.notes).toEqual([{ kind: 'curve-figures-differ', what: 'arc', givenFt: 160, drawnFt: 50 * Math.PI }]);
  });

  it('takes the shorter arc for a radius and chord', () => {
    const p = parseDescription('thence along a curve to the left, radius 100 ft, chord bears N 45 E, 100 ft');
    expect((p.calls[0] as CurveCall).deltaDeg).toBeCloseTo(60, 12);
    expect(p.calls[0]!.notes).toEqual([{ kind: 'curve-minor-arc' }]);
  });

  const bad: [string, unknown][] = [
    ['thence along a curve to the right with a radius of 100 feet', { kind: 'curve-missing', missing: ['size'] }],
    ['thence along a curve to the right, an arc length of 100 feet', { kind: 'curve-missing', missing: ['radius'] }],
    ['thence along a curve with a radius of 100 feet and an arc length of 50 feet, chord bears N 10 E', { kind: 'curve-missing', missing: ['turn'] }],
    ['thence along a curve to the left, radius 10 ft, chord bears N 45 E, 30 ft', { kind: 'curve-impossible' }],
    ['thence along a curve to the right with a radius of 100 feet and an arc length of 50 feet', { kind: 'tangent-unknown' }],
    ['thence along a non-tangent curve to the right with a radius of 100 feet and an arc length of 50 feet', { kind: 'curve-missing', missing: ['chord bearing'] }],
  ];
  it.each(bad)('reports %s', (text, problem) => {
    const p = parseDescription(text);
    expect(p.unreadable[0]?.problem).toEqual(problem);
  });
});

describe('a pasted paragraph in deed language', () => {
  const text =
    "That part of Lot 7 of Prairie View Subdivision, as recorded in Book 12 at Page 34 in the Recorder's office, described as follows: " +
    'Commencing at the Southwest corner of said Lot 7; thence North 0 degrees 00 minutes 00 seconds East along the West line of said Lot 7, ' +
    "a distance of 20.00 feet to the point of beginning; thence continuing North 0°00'00\" East, 150.00 feet to an iron pin; " +
    "thence North 90°00'00\" East, 100.00 feet; thence South 0°00'00\" East, 150.00 feet to a 5/8 inch iron pin; " +
    "thence along a curve to the right having a radius of 100.00 feet and a central angle of 60°00'00\", the chord of which bears " +
    "South 90°00'00\" West, 100.00 feet, to the point of beginning, containing 0.37 acres, more or less, in Champaign County, Illinois.";

  it('yields the tie call and the boundary calls in order', () => {
    const p = parseDescription(text);
    expect(p.unreadable).toEqual([]);
    expect(p.entries.map((e) => e.role)).toEqual(['tie', 'boundary', 'boundary', 'boundary', 'boundary']);
    expect(p.ties).toHaveLength(1);
    expect(p.ties[0]).toMatchObject({ kind: 'line', distanceFt: 20, bearing: { azimuthDeg: 0 } });
    expect(p.calls.map((c) => c.kind)).toEqual(['line', 'line', 'line', 'curve']);
    expect(p.calls.slice(0, 3).map((c) => [(c as LineCall).bearing.azimuthDeg, (c as LineCall).distanceFt])).toEqual([
      [0, 150],
      [90, 100],
      [180, 150],
    ]);
    expect(p.calls[3]).toMatchObject({ kind: 'curve', radiusFt: 100, deltaDeg: 60, turn: 'right', chord: { azimuthDeg: 270 } });
    expect(p.statedArea?.sqft).toBeCloseTo(0.37 * 43560, 9);
    expect(p.ignored).toHaveLength(1);
    expect(p.ignored[0]!.text.startsWith('That part of Lot 7')).toBe(true);
    expect(p.commencesWithoutBeginning).toBe(false);
  });

  it('says when a description commences but never names its point of beginning', () => {
    const p = parseDescription('Commencing at an iron pin; thence North 100 feet; thence East 50 feet');
    expect(p.ties).toEqual([]);
    expect(p.commencesWithoutBeginning).toBe(true);
  });
});
