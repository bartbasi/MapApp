// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { parseDescription } from './parse-description';
import { DEFAULT_OPTIONS, parseSavedSketch, serializeSketch, validateSketch, type SavedSketch } from './saved-sketch';

const TEXT =
  "Commencing at the SW corner of Lot 7; thence North 20.00 feet to the point of beginning; thence N 0°00'00\" E 150.00 ft; N 90°00'00\" E 100.00 ft; " +
  "S 0°00'00\" E 150.00 ft; thence along a curve to the right having a radius of 100.00 feet and a central angle of 60°00'00\", the chord of which bears S 90°00'00\" W, 100.00 feet";

function sample(): SavedSketch {
  const p = parseDescription(TEXT);
  return {
    format: 'mapapp-sketch',
    version: 1,
    id: 'a1b2c3',
    name: 'Lot 7 test',
    createdAt: '2026-12-03T15:04:05.000Z',
    updatedAt: '2026-12-03T15:10:00.000Z',
    source: { kind: 'description', text: TEXT, calls: p.calls, ties: p.ties },
    placement: {
      anchor: { corner: 0, at: { lng: -88.2434, lat: 40.1164, accuracyM: 3.2, source: 'gps', time: '2026-12-03T15:05:00.000Z' } },
      second: { corner: 2, at: { lng: -88.2430, lat: 40.1168, accuracyM: null, source: 'tap', time: null } },
      aim: null,
      rotationDeg: 0,
    },
    options: { ...DEFAULT_OPTIONS },
  };
}

describe('a saved sketch', () => {
  it('goes to JSON and back unchanged', () => {
    const s = sample();
    const back = parseSavedSketch(serializeSketch(s));
    expect(back).toEqual({ ok: true, sketch: s });
    expect(validateSketch(s)).toEqual([]);
  });

  it('keeps shapes and aliquot parts too', () => {
    const rect: SavedSketch = { ...sample(), source: { kind: 'rectangle', rectangle: { frontageFt: 66, depthFt: 132, frontBearingDeg: 90, start: 'front-left' } } };
    expect(parseSavedSketch(serializeSketch(rect))).toEqual({ ok: true, sketch: rect });
    const four: SavedSketch = {
      ...sample(),
      source: { kind: 'four-sided', fourSided: { frontFt: 90, rightFt: 141, backFt: 131, leftFt: 121, frontLeftAngleDeg: 99.5, frontBearingDeg: 0, start: 'front-right' } },
    };
    expect(parseSavedSketch(serializeSketch(four))).toEqual({ ok: true, sketch: four });
    const gp = (lng: number, lat: number) => ({ lng, lat, accuracyM: 4, source: 'gps' as const, time: '2026-12-03T15:05:00Z' });
    const aliquot: SavedSketch = {
      ...sample(),
      placement: null,
      source: {
        kind: 'aliquot',
        text: 'NW 1/4 of the SE 1/4',
        steps: [{ kind: 'quarter', which: 'se' }, { kind: 'quarter', which: 'nw' }],
        outer: [],
        corners: { ne: gp(-88.07, 40.066), nw: gp(-88.09, 40.066), sw: gp(-88.09, 40.052), se: gp(-88.07, 40.052) },
      },
    };
    expect(parseSavedSketch(serializeSketch(aliquot))).toEqual({ ok: true, sketch: aliquot });
  });

  it('keeps the notes for words left out and a mark read as a degree sign', () => {
    const text = `N89*15'17"E 100.00 ft to a point 2 feet from a post; S 0°44'43" E 50 ft; S 89°15'17" W 100 ft; N 0°44'43" W 50 ft`;
    const p = parseDescription(text);
    expect(p.calls[0]!.notes.map((n) => n.kind)).toEqual(['read-as-degree', 'left-out']);
    const s: SavedSketch = { ...sample(), source: { kind: 'description', text, calls: p.calls, ties: p.ties } };
    expect(validateSketch(s)).toEqual([]);
    expect(parseSavedSketch(serializeSketch(s))).toEqual({ ok: true, sketch: s });
  });

  it('may name the commencement point as the anchor when there are tie calls', () => {
    const s = sample();
    s.placement!.anchor.corner = 'commencement';
    expect(validateSketch(s)).toEqual([]);
  });
});

describe('malformed saved data is refused', () => {
  const broken: [string, (s: SavedSketch & Record<string, unknown>) => unknown, string[]][] = [
    ['another format', (s) => ({ ...s, format: 'other' }), ['format: not mapapp-sketch']],
    ['a later version', (s) => ({ ...s, version: 2 }), ['version: 2 is not 1; this app cannot read it']],
    ['a missing name', (s) => ({ ...s, name: undefined }), ['sketch.name: missing', 'sketch.name: not text']],
    ['an unknown field', (s) => ({ ...s, owner: 'x' }), ['sketch.owner: unknown field']],
    ['a bad time', (s) => ({ ...s, createdAt: 'yesterday' }), ['sketch.createdAt: not an ISO 8601 time']],
    [
      'an azimuth of 400',
      (s) => {
        (s.source as { calls: { bearing: { azimuthDeg: number } }[] }).calls[0]!.bearing.azimuthDeg = 400;
        return s;
      },
      ['sketch.source.calls[0].bearing.azimuthDeg: not a number from 0 up to 360'],
    ],
    [
      'a negative distance',
      (s) => {
        (s.source as { calls: { distanceFt: number }[] }).calls[1]!.distanceFt = -5;
        return s;
      },
      ['sketch.source.calls[1].distanceFt: not a number over 0'],
    ],
    [
      'a curve turning up',
      (s) => {
        (s.source as { calls: { turn?: string }[] }).calls[3]!.turn = 'up';
        return s;
      },
      ['sketch.source.calls[3].turn: not one of left, right'],
    ],
    [
      'a corner not in the figure',
      (s) => {
        s.placement!.anchor.corner = 9;
        return s;
      },
      ['sketch.placement.anchor.corner: not a number that is a corner of the figure (0 to 3)'],
    ],
    [
      'the second point on the anchor corner',
      (s) => {
        s.placement!.second!.corner = 0;
        return s;
      },
      ['sketch.placement.second.corner: the same corner as the anchor'],
    ],
    [
      'a commencement with no tie calls',
      (s) => {
        (s.source as { ties: unknown[] }).ties = [];
        s.placement!.anchor.corner = 'commencement';
        return s;
      },
      ['sketch.placement.anchor.corner: the description has no commencement point'],
    ],
    [
      'a latitude off the earth',
      (s) => {
        s.placement!.anchor.at.lat = 91;
        return s;
      },
      ['sketch.placement.anchor.at.lat: not a number from -90 to 90'],
    ],
    [
      'a negative accuracy',
      (s) => {
        s.placement!.anchor.at.accuracyM = -1;
        return s;
      },
      ['sketch.placement.anchor.at.accuracyM: not a number from 0, or null'],
    ],
    [
      'an unknown note',
      (s) => {
        (s.source as { calls: { notes: unknown[] }[] }).calls[0]!.notes = [{ kind: 'guessed' }];
        return s;
      },
      ['sketch.source.calls[0].notes[0].kind: not one of assumed-feet, more-or-less, other-distance, left-out, read-as-degree, curve-chord-only, curve-figures-differ, curve-minor-arc, curve-tangent'],
    ],
    ['an unknown figure', (s) => ({ ...s, options: { ...s.options, figure: 'fitted' } }), ['sketch.options.figure: not one of as-written, adjusted']],
    ['a scale option that is not true or false', (s) => ({ ...s, options: { ...s.options, scaleToSecond: 'yes' } }), ['sketch.options.scaleToSecond: not true or false']],
    ['too few calls', (s) => ({ ...s, source: { ...s.source, calls: [] } }), ['sketch.source.calls: fewer than 2 calls', 'sketch.placement.anchor.corner: the figure has no corners: it cannot be drawn', 'sketch.placement.second.corner: the figure has no corners: it cannot be drawn']],
    ['a placement on an aliquot part', (s) => ({ ...s, source: { kind: 'aliquot', text: 'NE 1/4', steps: [{ kind: 'quarter', which: 'ne' }], outer: [], corners: { ne: s.placement!.anchor.at, nw: s.placement!.anchor.at, sw: s.placement!.anchor.at, se: s.placement!.anchor.at } } }), ['sketch.placement: must be null for an aliquot part']],
  ];
  it.each(broken)('%s', (_, change, errors) => {
    const s = change(JSON.parse(serializeSketch(sample())));
    expect(parseSavedSketch(JSON.stringify(s))).toEqual({ ok: false, errors });
  });

  it('refuses a number that is not a number, given as a value rather than JSON', () => {
    const s = sample();
    s.placement!.anchor.at.accuracyM = Number.NaN;
    expect(parseSavedSketch(s)).toEqual({ ok: false, errors: ['sketch.placement.anchor.at.accuracyM: not a number from 0, or null'] });
  });

  it('refuses text that is not JSON, and values that are not objects', () => {
    expect(parseSavedSketch('{ nope')).toEqual({ ok: false, errors: ['not JSON'] });
    expect(parseSavedSketch('[]')).toEqual({ ok: false, errors: ['sketch: not an object'] });
    expect(parseSavedSketch(null)).toEqual({ ok: false, errors: ['sketch: not an object'] });
  });
});

describe('a placement set by pointing', () => {
  it('keeps an aim and a shape with no typed direction', () => {
    const s: SavedSketch = {
      ...sample(),
      source: { kind: 'rectangle', rectangle: { frontageFt: 66, depthFt: 132, frontBearingDeg: null, start: 'front-right' } },
    };
    s.placement = { ...s.placement!, second: null, aim: { toward: 3, at: { lng: -88.2431, lat: 40.1164, accuracyM: 4, source: 'gps', time: '2026-12-03T15:06:00.000Z' } } };
    expect(validateSketch(s)).toEqual([]);
    expect(parseSavedSketch(serializeSketch(s))).toEqual({ ok: true, sketch: s });
  });

  it('refuses an aim at the anchor corner, or one that is missing', () => {
    const s = sample();
    s.placement = { ...s.placement!, aim: { toward: 0, at: s.placement!.anchor.at } };
    expect(validateSketch(s)).toEqual(['sketch.placement.aim.toward: the same corner as the anchor']);
    const t = sample() as unknown as { placement: Record<string, unknown> };
    delete t.placement['aim'];
    expect(validateSketch(t)).toEqual(['sketch.placement.aim: missing']);
  });
});
