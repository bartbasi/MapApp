// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What an edit does to a placed sketch: corners renumbered clear the
// placement; sizes or directions corrected keep the marked corner.

import { describe, expect, it } from 'vitest';
import { parseDescription } from './parse-description';
import { callsRenumbered, placementAfterEdit } from './placement-after-edit';
import { DEFAULT_OPTIONS, validateSketch, type GroundPoint, type SavedSketch, type SketchSource } from './saved-sketch';
import { cornerNamer, placementEditText } from './sketch-text';

const NBSP = ' ';
const gps: GroundPoint = { lng: -88.2434, lat: 40.1164, accuracyM: 3, source: 'gps', time: '2026-12-03T15:05:00Z' };
const tap: GroundPoint = { lng: -88.2431, lat: 40.1167, accuracyM: null, source: 'tap', time: null };

const SQUARE = "N 0°00' E 100 ft; N 90°00' E 50 ft; S 0°00' E 100 ft; S 90°00' W 50 ft";

function described(text: string): SketchSource {
  const p = parseDescription(text);
  return { kind: 'description', text, calls: p.calls, ties: p.ties };
}

function sketch(source: SketchSource, anchor: number | 'commencement' = 2, second: number | null = null): SavedSketch {
  return {
    format: 'mapapp-sketch',
    version: 1,
    id: 's1',
    name: 'Test lot',
    createdAt: '2026-12-03T15:04:05Z',
    updatedAt: '2026-12-03T15:04:05Z',
    source,
    placement: { anchor: { corner: anchor, at: gps }, second: second === null ? null : { corner: second, at: tap }, aim: null, rotationDeg: 0 },
    options: { ...DEFAULT_OPTIONS },
  };
}

const edited = (s: SavedSketch, source: SketchSource): SavedSketch => ({ ...s, source, placement: null });

describe('an edit that renumbers the corners clears the placement', () => {
  const before = sketch(described(SQUARE), 2);

  it('a line inserted before the marked corner', () => {
    const after = edited(before, described("N 0°00' E 60 ft; N 0°00' E 40 ft; N 90°00' E 50 ft; S 0°00' E 100 ft; S 90°00' W 50 ft"));
    // Corner 2 (index) was the north-east corner; with a line put in before it, index 2 would be the north-west corner.
    expect(placementAfterEdit(before, after)).toEqual({ kind: 'cleared', why: 'corners-renumbered' });
  });

  it('a line taken out', () => {
    const after = edited(before, described("N 0°00' E 100 ft; N 90°00' E 50 ft; S 26°33'54\" W 111.80 ft"));
    expect(placementAfterEdit(before, after)).toEqual({ kind: 'cleared', why: 'corners-renumbered' });
  });

  it('two lines swapped, even with the same number of lines', () => {
    const after = edited(before, described("N 90°00' E 50 ft; N 0°00' E 100 ft; S 0°00' E 100 ft; S 90°00' W 50 ft"));
    expect(placementAfterEdit(before, after)).toEqual({ kind: 'cleared', why: 'corners-renumbered' });
  });

  it('the description turned into a rectangle', () => {
    const after = edited(before, { kind: 'rectangle', rectangle: { frontageFt: 50, depthFt: 100, frontBearingDeg: 90, start: 'front-left' } });
    expect(placementAfterEdit(before, after)).toEqual({ kind: 'cleared', why: 'kind-changed' });
  });

  it("a shape's starting corner changed", () => {
    const rect = sketch({ kind: 'rectangle', rectangle: { frontageFt: 50, depthFt: 100, frontBearingDeg: 90, start: 'front-left' } }, 0);
    const after = edited(rect, { kind: 'rectangle', rectangle: { frontageFt: 50, depthFt: 100, frontBearingDeg: 90, start: 'front-right' } });
    expect(placementAfterEdit(rect, after)).toEqual({ kind: 'cleared', why: 'start-changed' });
  });

  it('a commencement point taken away from under the anchor', () => {
    const withTie = sketch(described(`Commencing at the SW corner of Lot 7; thence North 20.00 feet to the point of beginning; thence ${SQUARE}`), 'commencement');
    expect(validateSketch(withTie)).toEqual([]);
    const after = edited(withTie, described(SQUARE));
    expect(placementAfterEdit(withTie, after)).toEqual({ kind: 'cleared', why: 'cannot-place' });
  });

  it('says so and asks for the sketch to be placed again', () => {
    expect(placementEditText({ kind: 'cleared', why: 'corners-renumbered' })).toBe(
      'Saved. Lines were added, taken out or put in another order, so the corners are numbered differently now. Place the sketch again.',
    );
  });
});

describe('an edit that only corrects sizes or directions keeps the marked corner', () => {
  const before = sketch(described(SQUARE), 2);

  it('a distance corrected', () => {
    const after = edited(before, described("N 0°00' E 100 ft; N 90°00' E 50 ft; S 0°00' E 110 ft; S 90°00' W 50 ft"));
    const r = placementAfterEdit(before, after);
    expect(r.kind).toBe('kept');
    if (r.kind !== 'kept') return;
    expect(r.placement.anchor).toEqual(before.placement!.anchor);
    // Corner 3 (index) moves 10 ft south; the anchor corner stays.
    expect(r.movedFt).toBeCloseTo(10, 3);
    expect(placementEditText(r)).toBe(`Saved. Corner 3 stays on the spot you marked. The changes moved the other corners by up to 10.0${NBSP}ft.`);
  });

  it('a bearing corrected, with the second corner kept', () => {
    const two = sketch(described(SQUARE), 0, 2);
    const after = edited(two, described("N 0°00' E 100 ft; N 89°00' E 50 ft; S 0°00' E 100 ft; S 90°00' W 50 ft"));
    const r = placementAfterEdit(two, after);
    expect(r.kind).toBe('kept');
    if (r.kind === 'kept') expect(placementEditText(r)).toMatch(/^Saved\. Corner 1 stays on the spot you marked, and the figure is still turned to fit corner 3\./);
  });

  it('a call that becomes equal to another, unchanged one, is a correction', () => {
    // Line 3 corrected to 50 ft matches no other changed line.
    const after = edited(before, described("N 0°00' E 100 ft; N 90°00' E 50 ft; S 0°00' E 50 ft; S 90°00' W 50 ft"));
    expect(placementAfterEdit(before, after).kind).toBe('kept');
  });

  it('a rectangle made a four-sided lot, from the same corner', () => {
    const rect = sketch({ kind: 'rectangle', rectangle: { frontageFt: 50, depthFt: 100, frontBearingDeg: 90, start: 'front-left' } }, 0);
    const after = edited(rect, {
      kind: 'four-sided',
      fourSided: { frontFt: 50, rightFt: 102, backFt: 48, leftFt: 100, frontLeftAngleDeg: 90, frontBearingDeg: 90, start: 'front-left' },
    });
    const r = placementAfterEdit(rect, after);
    expect(r.kind).toBe('kept');
    if (r.kind === 'kept') expect(placementEditText(r, cornerNamer(after.source))).toMatch(/^Saved\. Corner 1 \(front left\) stays on the spot you marked\./);
  });

  it('only retyped spaces: nothing moved', () => {
    const after = edited(before, described(SQUARE.replace(/; /g, ';   ')));
    const r = placementAfterEdit(before, after);
    expect(r.kind).toBe('same');
    expect(placementEditText(r)).toBe('Saved.');
  });

  it('a direction now typed drops the spot pointed at, and keeps the anchor', () => {
    const ground = sketch({ kind: 'rectangle', rectangle: { frontageFt: 50, depthFt: 100, frontBearingDeg: null, start: 'front-left' } }, 0);
    ground.placement!.aim = { toward: 1, at: tap };
    const after = edited(ground, { kind: 'rectangle', rectangle: { frontageFt: 50, depthFt: 100, frontBearingDeg: 90, start: 'front-left' } });
    const r = placementAfterEdit(ground, after);
    expect(r.kind).toBe('kept');
    if (r.kind === 'kept') expect(r.placement.aim).toBeNull();
  });

  it('a direction no longer typed, with nothing to set it: placed again', () => {
    const typed = sketch({ kind: 'rectangle', rectangle: { frontageFt: 50, depthFt: 100, frontBearingDeg: 90, start: 'front-left' } }, 0);
    const after = edited(typed, { kind: 'rectangle', rectangle: { frontageFt: 50, depthFt: 100, frontBearingDeg: null, start: 'front-left' } });
    expect(placementAfterEdit(typed, after)).toEqual({ kind: 'cleared', why: 'cannot-place' });
  });

  it('a sketch never placed has nothing to keep', () => {
    const unplaced = { ...before, placement: null };
    expect(placementAfterEdit(unplaced, edited(before, described(SQUARE)))).toEqual({ kind: 'none' });
  });
});

describe('callsRenumbered', () => {
  const calls = parseDescription(SQUARE).calls;
  it('is false for the same calls and for one call changed', () => {
    expect(callsRenumbered(calls, calls)).toBe(false);
    expect(callsRenumbered(calls, parseDescription("N 0°00' E 100 ft; N 90°00' E 51 ft; S 0°00' E 100 ft; S 90°00' W 50 ft").calls)).toBe(false);
  });
  it('is true for a different count or a moved call', () => {
    expect(callsRenumbered(calls, calls.slice(0, 3))).toBe(true);
    expect(callsRenumbered(calls, [calls[1]!, calls[2]!, calls[3]!, calls[0]!])).toBe(true);
  });
});

describe('the saved-sketch check refuses a corner the figure does not have', () => {
  it('a second corner or an aim past the last corner', () => {
    const s = sketch(described(SQUARE), 0, 4);
    expect(validateSketch(s)).toEqual(['sketch.placement.second.corner: not a number that is a corner of the figure (0 to 3)']);
    const a = sketch(described(SQUARE), 0);
    a.placement!.aim = { toward: 7, at: tap };
    expect(validateSketch(a)).toEqual(['sketch.placement.aim.toward: not a number that is a corner of the figure (0 to 3)']);
  });

  it('a corner that is not a whole number', () => {
    const s = sketch(described(SQUARE), 1.5 as number);
    expect(validateSketch(s)).toEqual(['sketch.placement.anchor.corner: not a number that is a corner of the figure (0 to 3)']);
  });

  it('any corner of a shape whose sides do not meet', () => {
    const s = sketch({ kind: 'four-sided', fourSided: { frontFt: 50, rightFt: 5, backFt: 5, leftFt: 500, frontLeftAngleDeg: 90, frontBearingDeg: 0, start: 'front-left' } }, 0);
    expect(validateSketch(s)).toEqual(['sketch.placement.anchor.corner: the figure has no corners: it cannot be drawn']);
  });
});
