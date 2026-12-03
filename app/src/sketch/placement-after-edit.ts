// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What happens to a placed sketch's placement when what was typed is changed.
//
// A placement names corners by number (corner 0 is the point of beginning,
// then round the figure). A number only keeps its meaning while the corners
// keep their order. So:
//
// - An edit that changes how many corners there are, or their order, clears
//   the placement: a line added or taken out, lines moved, a description
//   swapped for a shape or the other way, or a shape's starting corner
//   changed. The corner the user stood on would now be a different corner,
//   and the sketch would move without warning. The user places it again.
// - An edit that only corrects sizes or directions (the same lines in the
//   same order, a distance or bearing changed, a rectangle made a four-sided
//   lot) keeps the placement. The marked corner stays on the spot marked; the
//   other corners move, and the user is told by how much.
// - Anything that leaves the kept placement unusable (a commencement point
//   removed, a direction now to be set on the ground with nothing to set it)
//   clears it too.
//
// Calls are compared by what they draw (bearing, distance, curve), never by
// their place in the typed text, so retyping spaces changes nothing.

import { geodesicInverse } from './geodesic';
import { METERS_PER_FOOT, type Call } from './calls';
import { directionOnGround, placeSketch } from './place-sketch';
import { validateSketch, type SavedSketch, type SketchPlacement, type SketchSource } from './saved-sketch';

export type PlacementAfterEdit =
  /** It had no placement. */
  | { kind: 'none' }
  /** The figure on the ground did not change. */
  | { kind: 'same'; placement: SketchPlacement }
  /** Kept on the same marked corner; the corners farthest moved by movedFt. */
  | { kind: 'kept'; placement: SketchPlacement; movedFt: number }
  | { kind: 'cleared'; why: ClearedWhy };

export type ClearedWhy =
  /** Lines added, taken out or put in another order. */
  | 'corners-renumbered'
  /** A rectangle or four-sided lot now starts from the other front corner. */
  | 'start-changed'
  /** A description became a shape, or the other way. */
  | 'kind-changed'
  /** The kept placement no longer places the figure. */
  | 'cannot-place';

/** Below this a corner has not moved: a hundredth of a foot is far below what the map shows. */
const SAME_FT = 0.01;

/** What a call draws, as text that is equal exactly when two calls draw the same thing. */
export function callKey(c: Call): string {
  const r = (n: number) => n.toFixed(6);
  if (c.kind === 'line') return `L ${r(c.bearing.azimuthDeg)} ${r(c.distanceFt)}`;
  return `C ${r(c.radiusFt)} ${r(c.deltaDeg)} ${c.turn} ${r(c.chord.azimuthDeg)}`;
}

/**
 * True when two lists of calls do not keep their corners in the same order:
 * a different number of calls, or a call that was at one place now at
 * another. A changed call that matches no other old call is a correction.
 */
export function callsRenumbered(before: readonly Call[], after: readonly Call[]): boolean {
  if (before.length !== after.length) return true;
  const a = before.map(callKey);
  const b = after.map(callKey);
  const changed: number[] = [];
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) changed.push(i);
  // A call now at a changed place that was at another changed place has moved.
  return changed.some((i) => changed.some((j) => j !== i && b[i] === a[j]));
}

function cornerOrderChange(before: SketchSource, after: SketchSource): ClearedWhy | null {
  const shape = (s: SketchSource) => s.kind === 'rectangle' || s.kind === 'four-sided';
  if (before.kind === 'description' && after.kind === 'description') return callsRenumbered(before.calls, after.calls) ? 'corners-renumbered' : null;
  if (shape(before) && shape(after)) {
    const start = (s: SketchSource) => (s.kind === 'rectangle' ? s.rectangle.start : s.kind === 'four-sided' ? s.fourSided.start : null);
    return start(before) === start(after) ? null : 'start-changed';
  }
  return 'kind-changed';
}

/**
 * The placement an edited sketch should carry. `before` is the sketch as
 * saved; `after` is the edited sketch (its own placement is ignored).
 */
export function placementAfterEdit(before: SavedSketch, after: SavedSketch): PlacementAfterEdit {
  const old = before.placement;
  if (!old || before.source.kind === 'aliquot' || after.source.kind === 'aliquot') return { kind: 'none' };
  const why = cornerOrderChange(before.source, after.source);
  if (why) return { kind: 'cleared', why };
  let placement = old;
  // A direction now typed wins over a spot pointed at to set it.
  if (placement.aim && !placement.second && directionOnGround(before.source) && !directionOnGround(after.source)) placement = { ...placement, aim: null };
  const next: SavedSketch = { ...after, placement };
  const got = placeSketch(next);
  if (validateSketch(next).length > 0 || !got.ok) return { kind: 'cleared', why: 'cannot-place' };
  const was = placeSketch(before);
  if (!was.ok || was.placed.corners.length !== got.placed.corners.length) return { kind: 'kept', placement, movedFt: Number.NaN };
  let movedFt = 0;
  got.placed.corners.forEach((p, i) => {
    movedFt = Math.max(movedFt, geodesicInverse(was.placed.corners[i]!, p).distanceM / METERS_PER_FOOT);
  });
  return movedFt < SAME_FT ? { kind: 'same', placement } : { kind: 'kept', placement, movedFt };
}
