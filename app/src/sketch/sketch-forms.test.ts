// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { parseDescription } from './parse-description';
import {
  EMPTY_SHAPE_FORM,
  aimToward,
  cornerRefs,
  farCorner,
  formFromShape,
  partBox,
  readDegrees,
  readFeet,
  readTypedBearing,
  replaceSpan,
  shapeFromForm,
} from './sketch-forms';

describe('reading what is typed into a form', () => {
  it('reads lengths in feet, and refuses anything else', () => {
    expect(readFeet('66')).toBe(66);
    expect(readFeet(' 132.5 ft ')).toBe(132.5);
    expect(readFeet("66'")).toBe(66);
    expect(readFeet('1,320 feet')).toBe(1320);
    for (const bad of ['', '0', '-5', '66 m', 'sixty', '1,32', '12abc']) expect(readFeet(bad), bad).toBeNull();
  });

  it('reads angles with minutes and seconds', () => {
    expect(readDegrees('90')).toBe(90);
    expect(readDegrees("89°30'")).toBe(89.5);
    expect(readDegrees('89 30 36')).toBeCloseTo(89.51, 6);
    expect(readDegrees("89°75'")).toBeNull();
    expect(readDegrees('abc')).toBeNull();
  });

  it('reads a typed bearing as a deed writes it, or as degrees from north', () => {
    expect(readTypedBearing("N 89°30' E")).toEqual({ ok: true, deg: 89.5 });
    expect(readTypedBearing('S 0 15 E')).toEqual({ ok: true, deg: 179.75 });
    expect(readTypedBearing('East')).toEqual({ ok: true, deg: 90 });
    expect(readTypedBearing('271.5')).toEqual({ ok: true, deg: 271.5 });
    expect(readTypedBearing('400').ok).toBe(false);
    expect(readTypedBearing('northerly')).toEqual({ ok: false, message: '“northerly” is a general direction. Type the bearing, such as N 89°30\' E.' });
    expect(readTypedBearing('').ok).toBe(false);
  });
});

describe('a shape from its form', () => {
  it('makes a rectangle whose direction is set on the ground', () => {
    expect(shapeFromForm({ ...EMPTY_SHAPE_FORM, frontage: '66', depth: '132' })).toEqual({
      ok: true,
      source: { kind: 'rectangle', rectangle: { frontageFt: 66, depthFt: 132, frontBearingDeg: null, start: 'front-left' } },
    });
  });

  it('makes a four-sided lot with a typed bearing, and goes back to the same form', () => {
    const form = { ...EMPTY_SHAPE_FORM, shape: 'four-sided' as const, front: '50', right: '102', back: '48', left: '102', angle: '90', start: 'front-right' as const, direction: 'typed' as const, bearing: 'N 89 30 E' };
    const got = shapeFromForm(form);
    expect(got).toEqual({
      ok: true,
      source: { kind: 'four-sided', fourSided: { frontFt: 50, rightFt: 102, backFt: 48, leftFt: 102, frontLeftAngleDeg: 90, frontBearingDeg: 89.5, start: 'front-right' } },
    });
    if (got.ok) expect(formFromShape(got.source)).toEqual({ ...form, bearing: '89.5', frontage: '', depth: '' });
  });

  it('says what is wrong with each field', () => {
    const got = shapeFromForm({ ...EMPTY_SHAPE_FORM, frontage: 'x', depth: '', direction: 'typed', bearing: 'northerly' });
    expect(got.ok).toBe(false);
    if (!got.ok) expect(Object.keys(got.errors).sort()).toEqual(['bearing', 'depth', 'frontage']);
    const cannot = shapeFromForm({ ...EMPTY_SHAPE_FORM, shape: 'four-sided', front: '100', right: '10', back: '10', left: '100' });
    expect(cannot.ok).toBe(false);
    if (!cannot.ok) expect(cannot.errors.shape).toMatch(/cannot meet/);
  });
});

describe('the corners of a figure', () => {
  const desc = (text: string) => {
    const p = parseDescription(text);
    return { kind: 'description' as const, text, calls: p.calls, ties: p.ties };
  };

  it('lists a description’s corners, and its commencement point when it has one', () => {
    expect(cornerRefs(desc('N 0 E 100 ft; East 100 ft; South 100 ft; West 100 ft'))).toEqual([0, 1, 2, 3]);
    expect(cornerRefs(desc('Commencing at the SW corner; thence North 20 ft to the point of beginning; thence North 100 ft; East 100 ft; South 100 ft; West 100 ft'))).toEqual([0, 1, 2, 3, 'commencement']);
  });

  it('points a rectangle along its front line from either front corner', () => {
    const fromLeft = { kind: 'rectangle' as const, rectangle: { frontageFt: 66, depthFt: 132, frontBearingDeg: null, start: 'front-left' as const } };
    const fromRight = { kind: 'rectangle' as const, rectangle: { ...fromLeft.rectangle, start: 'front-right' as const } };
    // From the front left corner (corner 1) toward the front right (corner 2).
    expect(aimToward(fromLeft, 0)).toBe(1);
    // Started from the front right corner (corner 1), the front left is corner 4.
    expect(aimToward(fromRight, 0)).toBe(3);
    expect(aimToward(fromRight, 3)).toBe(0);
    expect(farCorner(fromLeft, 0)).toBe(2);
  });

  it('points a description along the line that leaves the corner', () => {
    const d = desc('N 0 E 100 ft; East 100 ft; South 100 ft; West 100 ft');
    expect(aimToward(d, 0)).toBe(1);
    expect(aimToward(d, 3)).toBe(0);
  });
});

describe('small things', () => {
  it('puts a corrected call back in its place in the text', () => {
    expect(replaceSpan('thence N 10 E 100 ft; thence S 10 X 100 ft', { start: 22, end: 43 }, 'thence S 10 E 100 ft')).toBe('thence N 10 E 100 ft; thence S 10 E 100 ft');
  });

  it('draws a part in its section', () => {
    expect(partBox([])).toEqual({ x: 0, y: 0, w: 1, h: 1 });
    expect(partBox([{ kind: 'quarter', which: 'se' }, { kind: 'quarter', which: 'nw' }])).toEqual({ x: 0.5, y: 0.25, w: 0.25, h: 0.25 });
    expect(partBox([{ kind: 'half', which: 'n' }, { kind: 'half', which: 'e' }])).toEqual({ x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
  });
});
