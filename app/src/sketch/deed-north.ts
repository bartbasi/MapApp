// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the user says about the north a description's bearings use, when
// they know it, and what that does to how far off the sketch may be.
//
// THE CHOICE
//
// - "True north": the deed or plat says its bearings are true (or come from
//   a survey tied to true north). The figure is drawn to true north as
//   before, and the allowance for its turn drops from 1 degree to
//   TRUE_NORTH_TURN_DEG (half a degree): older surveys found true north by
//   sighting the sun or Polaris, good to a fraction of a degree, not to
//   nothing.
// - "Not known": the default. The allowance stays at 1 degree
//   (ONE_ANCHOR_TURN_DEG), as before, and the text says a description may
//   use magnetic north of its year, grid north or a north its surveyor
//   chose, and that marking a second corner removes the question.
//
// Magnetic north of a given year is not offered. Turning such bearings to
// true north needs the magnetic declination at the place for that year,
// which needs a model of the earth's field through past centuries kept in
// the app and checked against a published calculator. The app has no such
// model, and a guessed correction would be worse than the honest allowance
// with the advice to mark a second corner.

import { ONE_ANCHOR_TURN_DEG } from './uncertainty';
import type { SketchOptions } from './saved-sketch';

export type DeedNorth = 'true' | 'not-known';

export const TRUE_NORTH_TURN_DEG = 0.5;

/** The options a choice sets. */
export function deedNorthOptions(choice: DeedNorth): Pick<SketchOptions, 'bearingBasis' | 'turnAllowanceDeg'> {
  return choice === 'true' ? { bearingBasis: 'true', turnAllowanceDeg: TRUE_NORTH_TURN_DEG } : { bearingBasis: 'not-stated', turnAllowanceDeg: ONE_ANCHOR_TURN_DEG };
}

/** The choice a sketch's options stand for; null for a basis set some other way (magnetic, grid, assumed). */
export function deedNorthOf(o: Pick<SketchOptions, 'bearingBasis'>): DeedNorth | null {
  return o.bearingBasis === 'true' ? 'true' : o.bearingBasis === 'not-stated' ? 'not-known' : null;
}

export const DEED_NORTH_QUESTION = 'Which north does the description use?';
export const DEED_NORTH_LABELS: Record<DeedNorth, string> = { true: 'True north', 'not-known': 'Not known' };
