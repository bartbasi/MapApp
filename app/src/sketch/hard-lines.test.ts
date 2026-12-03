// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Hard lines in the styles of typed, scanned and hand-copied Illinois deeds
// and plats, each with the one right outcome: read as a given bearing and
// distance (with exactly these notes), or reported with exactly this
// problem. The rule: a wrong reading with no warning is the worst outcome;
// "could not be read" is always acceptable.
//
// The first block is the independent review's set (2026-12-03). Every line
// here is made up for the test. None is from a real deed.

import { describe, expect, it } from 'vitest';
import { quadrantText, type CallNote, type CurveCall } from './calls';
import { parseDescription, type CallProblem } from './parse-description';

type Outcome = { read: string; ft: number; notes?: CallNote[] } | { unread: CallProblem };

function check(text: string, expected: Outcome[]): void {
  const p = parseDescription(text);
  const got: Outcome[] = p.entries.map((e) => {
    if (!e.call) return { unread: e.problem! };
    if (e.call.kind !== 'line') throw new Error(`${text}: a curve, not a line`);
    return { read: quadrantText(e.call.bearing.azimuthDeg), ft: Math.round(e.call.distanceFt * 1000) / 1000, notes: e.call.notes };
  });
  expect(got, text).toEqual(expected.map((x) => ('read' in x ? { ...x, notes: x.notes ?? [] } : x)));
}

const N89 = `N 89°15'17" E`;
const leftOut = (t: string): CallNote => ({ kind: 'left-out', text: t });
const asDegree = (mark: string, bearing: string): CallNote => ({ kind: 'read-as-degree', mark, bearing });
const assumedFeet: CallNote = { kind: 'assumed-feet' };
const mol: CallNote = { kind: 'more-or-less' };

describe('the review set: misread with no warning before this change', () => {
  const rows: [string, Outcome[]][] = [
    [`thence N89*15'17"E 100.00'`, [{ read: N89, ft: 100, notes: [asDegree('*', `N89*15'17"E`)] }]],
    [`thence N 89o15'17" E 100.00 ft`, [{ read: N89, ft: 100, notes: [asDegree('o', `N 89o15'17" E`)] }]],
    [`thence N 89O15'17" E 100.00 ft`, [{ read: N89, ft: 100, notes: [asDegree('O', `N 89O15'17" E`)] }]],
    [`thence N 89^15'17" E 100.00 ft`, [{ read: N89, ft: 100, notes: [asDegree('^', `N 89^15'17" E`)] }]],
    [`thence N 89º15'17" E 100.00 ft`, [{ read: N89, ft: 100 }]],
    [`thence N 89ᵒ15'17" E 100.00 ft`, [{ read: N89, ft: 100 }]],
    [`thence N89d15'17"E 100.00 ft`, [{ read: N89, ft: 100 }]],
    [`thence N89deg15'17"E 100.00 ft`, [{ read: N89, ft: 100 }]],
    [
      `thence S 0°10' W, along a line 33 feet east of and parallel with the west line of said quarter, 660 feet`,
      [{ read: `S 0°10'00" W`, ft: 660, notes: [leftOut('along a line 33 feet east of and parallel with the west line of said quarter')] }],
    ],
    ['thence North 20 feet from the well 150 feet', [{ read: 'North', ft: 150, notes: [leftOut('20 feet from the well')] }]],
    ['thence N 45 E 100 M/L', [{ read: `N 45°00'00" E`, ft: 100, notes: [assumedFeet, mol] }]],
    ['thence N 45 E 100 varas', [{ unread: { kind: 'unknown-unit', text: '100 varas', word: 'varas' } }]],
    [`thence N 89#15'17" E 100 ft`, [{ unread: { kind: 'bearing-garbled', text: `N 89#15'17" E`, odd: '#' } }]],
    [`thence N 89*15*17 E 100 ft`, [{ unread: { kind: 'bearing-garbled', text: 'N 89*15*17 E', odd: '*' } }]],
  ];
  it.each(rows)('%s', (text, expected) => check(text, expected));
});

describe('scanned deeds: letters for numbers, marks lost or doubled', () => {
  const rows: [string, Outcome[]][] = [
    [`thence N 89°l5'17" E 100.00 ft`, [{ unread: { kind: 'bearing-garbled', text: `N 89°l5'17" E`, odd: 'l' } }]],
    [`thence N 89°15'l7" E 100.00 ft`, [{ unread: { kind: 'bearing-garbled', text: `N 89°15'l7" E`, odd: 'l' } }]],
    [`thence N 8O°15'17" E 100.00 ft`, [{ unread: { kind: 'bearing-garbled', text: `N 8O°15'17" E`, odd: 'O' } }]],
    // "4O" may be 40 or 4 degrees: never guessed.
    ['thence N 4O E 100 ft', [{ unread: { kind: 'bearing-garbled', text: 'N 4O E', odd: 'O' } }]],
    [`thence N 4O 15' E 100 ft`, [{ unread: { kind: 'bearing-garbled', text: `N 4O 15' E`, odd: 'O' } }]],
    // As a zero, "45o" would be 450 degrees, so the o can only be a degree sign.
    ['thence N 45o E 100 ft', [{ read: `N 45°00'00" E`, ft: 100, notes: [asDegree('o', 'N 45o E')] }]],
    [`thence N 4o15' E 100 ft`, [{ read: `N 4°15'00" E`, ft: 100, notes: [asDegree('o', `N 4o15' E`)] }]],
    [`thence N 89 o 15' E 100 ft`, [{ read: `N 89°15'00" E`, ft: 100, notes: [asDegree('o', `N 89 o 15' E`)] }]],
    [`thence N 89°°15'17" E 100.00 ft`, [{ unread: { kind: 'bearing-garbled', text: `N 89°°15'17" E`, odd: null } }]],
    [`thence N 89, 15' 17" E 100 ft`, [{ unread: { kind: 'bearing-garbled', text: `N 89, 15' 17" E`, odd: null } }]],
    [`thence 5 45°30' E 100.00 ft`, [{ unread: { kind: 'no-north-south', text: `5 45°30' E` } }]],
    ['5 45 30 E 100 ft', [{ unread: { kind: 'no-north-south', text: '5 45 30 E' } }]],
    [`thence S 45°30' E 1OO.OO ft`, [{ unread: { kind: 'garbled-number', text: '1OO.OO' } }]],
    [`thence N 45°30' E l00.00 ft`, [{ unread: { kind: 'garbled-number', text: 'l00.00' } }]],
    [`thence N 89°15'17" E 1OO.00 ft`, [{ unread: { kind: 'garbled-number', text: '1OO.00' } }]],
    [`thence N 89°15'17" E 100.0O ft`, [{ unread: { kind: 'garbled-number', text: '100.0O' } }]],
    ['thence S 45 E 1l0 ft', [{ unread: { kind: 'garbled-number', text: '1l0' } }]],
  ];
  it.each(rows)('%s', (text, expected) => check(text, expected));
});

describe('the many ways a bearing is written', () => {
  const rows: [string, Outcome[]][] = [
    [`thence N 89°15' E 100.00 ft`, [{ read: `N 89°15'00" E`, ft: 100 }]],
    [`thence N 89° 15' 17" E 100.00 ft`, [{ read: N89, ft: 100 }]],
    ['thence N 89-15-17 E 100.00 ft', [{ read: N89, ft: 100 }]],
    ['thence N 89-15-17-E 100 ft', [{ read: N89, ft: 100 }]],
    ['thence N 89 15 17 E 100.00 ft', [{ read: N89, ft: 100 }]],
    [`thence N 89 15' 17" E 100.00'`, [{ read: N89, ft: 100 }]],
    [`thence N 89 15'17"E 100.00'`, [{ read: N89, ft: 100 }]],
    [`thence N 89°15'17 E 100.00 ft`, [{ read: N89, ft: 100 }]],
    ['thence North 89 degrees 15 minutes 17 seconds East 100.00 feet', [{ read: N89, ft: 100 }]],
    ['thence N 0 deg. 15 min. W. 132 ft.', [{ read: `N 0°15'00" W`, ft: 132 }]],
    [`thence N.89°15'E.100.00 ft.`, [{ read: `N 89°15'00" E`, ft: 100 }]],
    [`thence N 89° 15.5' E 100 ft`, [{ read: `N 89°15'30" E`, ft: 100 }]],
    ['thence N 89 15 E 100', [{ read: `N 89°15'00" E`, ft: 100, notes: [assumedFeet] }]],
    [`thence S89°59'W 660.0 ft. to the W. line of the NE 1/4`, [{ read: `S 89°59'00" W`, ft: 660 }]],
    [`thence S 89°45'W along the North line of the S 1/2 of said quarter 1320 feet`, [{ read: `S 89°45'00" W`, ft: 1320 }]],
    ['thence Northeasterly 100 feet', [{ unread: { kind: 'vague-direction', word: 'Northeasterly' } }]],
  ];
  it.each(rows)('%s', (text, expected) => check(text, expected));
});

describe('units: chains, links, rods, more or less, and units the app does not know', () => {
  const rows: [string, Outcome[]][] = [
    ['thence East 12.50 chs. to a stone', [{ read: 'East', ft: 825 }]],
    ['thence South 40 rods', [{ read: 'South', ft: 660 }]],
    ['thence N 45 E 20 rds.', [{ read: `N 45°00'00" E`, ft: 330 }]],
    [`thence N 0°15' W 2 chains 50 links`, [{ read: `N 0°15'00" W`, ft: 165 }]],
    ['thence East 10 chs. 25 lks.', [{ read: 'East', ft: 676.5 }]],
    [`thence S 89°45' W 8 rods 4 feet`, [{ read: `S 89°45'00" W`, ft: 136 }]],
    ['thence S 45 W, 4 chains and 50 links', [{ read: `S 45°00'00" W`, ft: 297 }]],
    ['thence S 45 E 3 chains 33 1/3 links', [{ read: `S 45°00'00" E`, ft: 220 }]],
    ['thence S 45 E 150 ft 6 in to an iron pin', [{ read: `S 45°00'00" E`, ft: 150.5 }]],
    ['thence N 45 E 100 lineal feet', [{ read: `N 45°00'00" E`, ft: 100 }]],
    // "in" before a word is not inches.
    ['thence N 45 E 100 in a straight line', [{ read: `N 45°00'00" E`, ft: 100, notes: [assumedFeet] }]],
    // A bare m with nothing else to explain it is meters.
    ['thence N 45 E 100 m', [{ read: `N 45°00'00" E`, ft: 328.084 }]],
    ['thence North 150 feet, more or less, to the south line of the alley', [{ read: 'North', ft: 150, notes: [mol] }]],
    [`thence ${N89} 100.00 feet more or less`, [{ read: N89, ft: 100, notes: [mol] }]],
    [`thence ${N89} 100.00 feet m.o.l.`, [{ read: N89, ft: 100, notes: [mol] }]],
    [`thence ${N89} 100.00 ft. M/L`, [{ read: N89, ft: 100, notes: [mol] }]],
    ['thence N 45 E 100 paces', [{ unread: { kind: 'unknown-unit', text: '100 paces', word: 'paces' } }]],
  ];
  it.each(rows)('%s', (text, expected) => check(text, expected));
});

describe("choosing a call's distance", () => {
  const rows: [string, Outcome[]][] = [
    [
      'thence North along a line 20 feet west of the east line of Lot 4, a distance of 132.00 feet',
      [{ read: 'North', ft: 132, notes: [leftOut('along a line 20 feet west of the east line of Lot 4')] }],
    ],
    ['thence East 50 feet to a point 25 feet north of the south line of said lot', [{ read: 'East', ft: 50, notes: [leftOut('a point 25 feet north of the south line of said lot')] }]],
    ['thence South along the center of a 16 foot wide alley 120 feet', [{ read: 'South', ft: 120, notes: [leftOut('along the center of a 16 foot wide alley')] }]],
    ['thence North on a strip of land being 30 feet in width, 200 feet', [{ read: 'North', ft: 200, notes: [leftOut('on a strip of land being 30 feet in width')] }]],
    [
      `thence S 0°10' W 660 feet along a line parallel with and 33 feet east of the west line of said quarter`,
      [{ read: `S 0°10'00" W`, ft: 660, notes: [leftOut('along a line parallel with and 33 feet east of the west line of said quarter')] }],
    ],
    [`thence S 0°10' W along the west line 33 feet distant from the section line 660 feet`, [{ read: `S 0°10'00" W`, ft: 660, notes: [leftOut('along the west line 33 feet distant from the section line')] }]],
    [`thence ${N89.replace('E', 'W')} 100.00 feet to a point 2 feet from a fence post`, [{ read: `N 89°15'17" W`, ft: 100, notes: [leftOut('a point 2 feet from a fence post')] }]],
    [`thence ${N89} 100 feet, being 20 feet south of the fence`, [{ read: N89, ft: 100, notes: [leftOut('being 20 feet south of the fence')] }]],
    [`thence S 45°00' E 100 feet to a point 10 ft. N. of the creek`, [{ read: `S 45°00'00" E`, ft: 100, notes: [leftOut('a point 10 ft. N. of the creek')] }]],
    ['thence S 45 E within 2 feet of the fence 100 feet', [{ read: `S 45°00'00" E`, ft: 100, notes: [leftOut('within 2 feet of the fence')] }]],
    ['thence West 132 feet to a point which is 66 feet East of the West line of Section 12', [{ read: 'West', ft: 132, notes: [leftOut('a point which is 66 feet East of the West line of Section 12')] }]],
    // Two candidates: "a distance of" decides, and the other is shown.
    ['thence East 66 feet along the alley, a distance of 66.00 feet', [{ read: 'East', ft: 66, notes: [leftOut('66 feet along the alley')] }]],
    [`thence N 0°15' W for 132 feet`, [{ read: `N 0°15'00" W`, ft: 132 }]],
    // Two candidates and nothing to decide: the user chooses.
    ['thence East 300 feet to the fence, 310 feet', [{ unread: { kind: 'several-distances', texts: ['300 feet', '310 feet'] } }]],
    [`thence N 45°00' E 100 feet (100.05 feet measured)`, [{ unread: { kind: 'several-distances', texts: ['100 feet', '100.05 feet'] } }]],
    [`thence N 0°15' W 100.00'(R) 99.85'(M)`, [{ unread: { kind: 'several-distances', texts: [`100.00'`, `99.85'`] } }]],
    // Only a reference: never taken as the length.
    ['thence East 20 feet from the well', [{ unread: { kind: 'distance-is-reference', text: '20 feet from the well' } }]],
    // A number after "said lot" with a unit or decimals is a distance, not a lot number.
    [`thence ${N89} along the north line of said lot 100.00 feet to the northeast corner thereof`, [{ read: N89, ft: 100 }]],
    [`thence ${N89} along the north line of said lot 150.5 feet`, [{ read: N89, ft: 150.5 }]],
  ];
  it.each(rows)('%s', (text, expected) => check(text, expected));
});

describe('how calls are joined and ended', () => {
  const rows: [string, Outcome[]][] = [
    ['thence North 100 feet and East 50 feet', [{ read: 'North', ft: 100 }, { read: 'East', ft: 50 }]],
    [`N 89°15'17"E, 100.00 feet; S 0°44'43"E, 50.00 feet`, [{ read: N89, ft: 100 }, { read: `S 0°44'43" E`, ft: 50 }]],
    [`thence S 0°44'43" E 50.00 feet and N 89°15'17" W 100.00 feet`, [{ read: `S 0°44'43" E`, ft: 50 }, { read: `N 89°15'17" W`, ft: 100 }]],
    [`thence North 150' 6", East 66'`, [{ read: 'North', ft: 150.5 }, { read: 'East', ft: 66 }]],
    [`thence N 100', E 50'`, [{ read: 'North', ft: 100 }, { read: 'East', ft: 50 }]],
    ['thence West 66 feet to the point of beginning', [{ read: 'West', ft: 66 }]],
    [`thence ${N89} 100.00 feet to the point of beginning`, [{ read: N89, ft: 100 }]],
    ['thence West to the point of beginning', [{ unread: { kind: 'no-distance' } }]],
    ['thence South 100 feet to the point of beginning, containing 1.5 acres', [{ read: 'South', ft: 100 }]],
    [`thence continuing ${N89} 50.00 feet`, [{ read: N89, ft: 50 }]],
    ['thence along said line 100 feet', [{ unread: { kind: 'no-bearing' } }]],
    [`thence along said line N 0°15' W 132 ft`, [{ read: `N 0°15'00" W`, ft: 132 }]],
  ];
  it.each(rows)('%s', (text, expected) => check(text, expected));
});

describe('curve calls', () => {
  it('reads a curve with an arc distance and a chord', () => {
    const p = parseDescription(`thence along a curve to the left having a radius of 300.00 feet, an arc distance of 50.00 feet, chord bears N 10°00'00" W 49.94 feet`);
    const c = p.calls[0] as CurveCall;
    expect(p.unreadable).toEqual([]);
    expect(c).toMatchObject({ kind: 'curve', radiusFt: 300, turn: 'left', chord: { azimuthDeg: 350 }, notes: [] });
    expect(c.deltaDeg).toBeCloseTo((50 / 300) * (180 / Math.PI), 12);
  });

  it('reports a radius in a unit it does not know', () => {
    const p = parseDescription('thence along a curve to the right, radius 100 varas, arc 50 feet, chord bears N 10 E 49.9 feet');
    expect(p.unreadable[0]?.problem).toEqual({ kind: 'unknown-unit', text: '100 varas', word: 'varas' });
  });

  it('reports a garbled chord bearing rather than drawing the curve without it', () => {
    const p = parseDescription(`thence along a curve to the right, radius 100 ft, arc 50 ft, chord bears N 1O°00' E 49.9 ft`);
    expect(p.unreadable[0]?.problem).toEqual({ kind: 'bearing-garbled', text: `N 1O°00' E`, odd: 'O' });
  });

  it('notes a stand-in degree sign in a chord bearing', () => {
    const p = parseDescription(`thence along a curve to the right, radius 100 ft, arc 50 ft, chord bears N 10*00' E 49.48 ft`);
    expect(p.calls[0]!.notes).toEqual([asDegree('*', `N 10*00' E`)]);
  });
});
