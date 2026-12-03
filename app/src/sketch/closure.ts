// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// How well a description closes, and which call is most likely at fault
// when it does not.
//
// THE VERDICT
//
// - Closes well: the gap is at most 1 part in 5,000 of the perimeter, or
//   half a foot. A modern plat rounded to hundredths of a foot and to the
//   second closes far better than 1 in 5,000; a gap this small is also
//   much smaller than a phone's GPS error, so it cannot be seen on the map.
// - Closes loosely: up to 1 part in 500. Old descriptions in chains and
//   links with bearings to the quarter degree often close only this well.
// - Does not close: more than 1 part in 500. A number was probably mistyped
//   or a call left out.
//
// THE FAULT FINDER
//
// For a description that does not close well, each call is changed in the
// ways a slip of the pen or the keyboard changes it, one call at a time, and
// the description is walked again:
// - a quadrant letter swapped: N for S (the bearing becomes 180° − θ) or E
//   for W (360° − θ), or both (the call reversed);
// - the length alone wrong (the gap lies along the call);
// - the bearing alone wrong (the gap swings the call's end round its start).
// A change that makes the description close well, and leaves at most
// SUSPECT_GAP_FT or a hundredth of the gap it started with, is a suspect:
// it explains the whole gap, not just enough of it to pass. A swapped
// letter is the most likely fault when exactly one call has one.
// Otherwise, when exactly one suspect of any kind exists, that is it. When
// several calls could each explain the gap (two parallel sides could each
// be the wrong length), none is named as most likely, and all are listed.
// The gap itself is also given as the call that would close the figure, in
// case a call was left out.
//
// A curve turned the wrong way (left for right) cannot be found: its chord,
// and so the closure, is the same either way; only the area changes.

import { normalizeDeg, type Call } from './calls';
import { walkCalls, type Traverse, type XY } from './traverse';

export const WELL_RATIO = 5000;
export const WELL_GAP_FT = 0.5;
export const LOOSE_RATIO = 500;
export const SUSPECT_GAP_FT = 0.05;

export type ClosureVerdict = 'closes-well' | 'closes-loosely' | 'does-not-close' | 'too-few-calls';

export function closureVerdict(t: Traverse): ClosureVerdict {
  if (t.legs.length < 2) return 'too-few-calls';
  const { gapFt } = t.closure;
  if (gapFt <= WELL_GAP_FT || gapFt * WELL_RATIO <= t.perimeterFt) return 'closes-well';
  if (gapFt * LOOSE_RATIO <= t.perimeterFt) return 'closes-loosely';
  return 'does-not-close';
}

export type SuspectKind = 'north-south-swapped' | 'east-west-swapped' | 'reversed' | 'length' | 'bearing';

export interface Suspect {
  /** Index into the calls. */
  index: number;
  kind: SuspectKind;
  /** The call as it would have to be for the description to close. */
  fixed: Call;
  /** The gap left with that change, in feet. */
  gapAfterFt: number;
}

export interface FaultReport {
  suspects: Suspect[];
  /** The suspect most likely at fault, or null when none or several stand out. */
  mostLikely: Suspect | null;
  /** The call that would close the figure, from its end back to its start. */
  closingAzimuthDeg: number;
  closingDistanceFt: number;
}

function withBearing(call: Call, azimuthDeg: number): Call {
  const az = normalizeDeg(azimuthDeg);
  if (call.kind === 'line') return { ...call, bearing: { ...call.bearing, azimuthDeg: az } };
  return { ...call, chord: { ...call.chord, azimuthDeg: az } };
}

/** The ways one call may have been mistyped, as changed calls. */
function letterSwaps(call: Call): { kind: SuspectKind; fixed: Call }[] {
  const out: { kind: SuspectKind; fixed: Call }[] = [];
  const bearing = call.kind === 'line' ? call.bearing : call.chord;
  const az = bearing.azimuthDeg;
  if (bearing.form === 'quadrant') {
    out.push({ kind: 'north-south-swapped', fixed: withBearing(call, 180 - az) });
    out.push({ kind: 'east-west-swapped', fixed: withBearing(call, 360 - az) });
  }
  if (bearing.form === 'quadrant' || bearing.form === 'due' || bearing.form === 'azimuth') {
    out.push({ kind: 'reversed', fixed: withBearing(call, az + 180) });
  }
  return out;
}

/** Finds the calls that, changed alone, would make the description close well. */
export function findFaults(calls: readonly Call[], start: XY = [0, 0]): FaultReport {
  const t = walkCalls(calls, start);
  const report: FaultReport = { suspects: [], mostLikely: null, closingAzimuthDeg: t.closure.azimuthDeg, closingDistanceFt: t.closure.gapFt };
  if (closureVerdict(t) === 'closes-well' || closureVerdict(t) === 'too-few-calls') return report;
  // The vector from start to end: what has to be taken out.
  const ex = -t.closure.dx;
  const ey = -t.closure.dy;
  const limit = Math.max(SUSPECT_GAP_FT, t.closure.gapFt / 100);
  const tryFix = (index: number, kind: SuspectKind, fixed: Call) => {
    const changed = calls.map((c, i) => (i === index ? fixed : c));
    const after = walkCalls(changed, start);
    if (closureVerdict(after) === 'closes-well' && after.closure.gapFt <= limit) report.suspects.push({ index, kind, fixed, gapAfterFt: after.closure.gapFt });
  };
  calls.forEach((call, i) => {
    for (const s of letterSwaps(call)) tryFix(i, s.kind, s.fixed);
    if (call.kind !== 'line') return;
    const az = call.bearing.azimuthDeg * (Math.PI / 180);
    const ux = Math.sin(az);
    const uy = Math.cos(az);
    // The length alone: take out the part of the gap that lies along the call.
    const newLength = call.distanceFt - (ex * ux + ey * uy);
    if (newLength > 0) tryFix(i, 'length', { ...call, distanceFt: newLength });
    // The bearing alone: point the call at where it would have to end.
    const nx = call.distanceFt * ux - ex;
    const ny = call.distanceFt * uy - ey;
    const newAz = Math.atan2(nx, ny) * (180 / Math.PI);
    if (Math.abs(((newAz - call.bearing.azimuthDeg + 540) % 360) - 180) > 1e-6) tryFix(i, 'bearing', withBearing(call, newAz));
  });
  report.suspects.sort((a, b) => a.gapAfterFt - b.gapAfterFt);
  const typos = report.suspects.filter((s) => s.kind !== 'length' && s.kind !== 'bearing');
  const typoCalls = new Set(typos.map((s) => s.index));
  if (typoCalls.size === 1) report.mostLikely = typos[0]!;
  else if (typoCalls.size === 0 && new Set(report.suspects.map((s) => s.index)).size === 1) report.mostLikely = report.suspects[0]!;
  return report;
}
