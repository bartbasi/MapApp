// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The calls of a lot description, as plain data: what the parser makes from
// typed text, what the shapes make from a few numbers, and what a saved
// sketch stores. Every length is in feet and every direction is an azimuth:
// degrees clockwise from the description's north, 0 up to 360.
//
// Feet are international feet (0.3048 m). Illinois descriptions were written
// in US survey feet, which differ by 2 parts in a million: 0.01 ft in a mile.

/** Feet in each unit a description may use. */
export const FEET_PER: Readonly<Record<LengthUnit, number>> = {
  ft: 1,
  in: 1 / 12,
  yd: 3,
  m: 1 / 0.3048,
  ch: 66,
  rd: 16.5,
  lk: 0.66,
};

/** A unit of length: feet, inches, yards, meters, chains (66 ft), rods, poles or perches (16.5 ft), links (0.66 ft). */
export type LengthUnit = 'ft' | 'in' | 'yd' | 'm' | 'ch' | 'rd' | 'lk';

export const METERS_PER_FOOT = 0.3048;
export const SQ_FT_PER_ACRE = 43560;

/** Where a piece of the typed text is: character offsets, end not included. */
export interface TextSpan {
  start: number;
  end: number;
}

/**
 * How a direction was written: a quadrant bearing (N 89°30' E), a due
 * direction (North), an azimuth (az 271.5), or worked out by the app (a
 * shape's sides, a curve's chord from the line before it).
 */
export type BearingForm = 'quadrant' | 'due' | 'azimuth' | 'computed';

export interface Bearing {
  /** Degrees clockwise from the description's north, 0 up to 360. */
  azimuthDeg: number;
  form: BearingForm;
  /** As typed, or as the app wrote it for a computed bearing. */
  text: string;
}

export type Turn = 'left' | 'right';

/** Something the parser wants the user to know about a call it could read. */
export type CallNote =
  /** A distance with no unit, read as feet. */
  | { kind: 'assumed-feet' }
  /** "more or less" follows the distance. */
  | { kind: 'more-or-less' }
  /** The call names another distance as well; the first was used. Made by older versions of the reader only; kept so saved sketches still load. */
  | { kind: 'other-distance'; text: string }
  /** Words of the call with a number in them that the reader did not use, as typed: shown so the user can check them. */
  | { kind: 'left-out'; text: string }
  /** A stand-in mark, such as an asterisk or a letter o, was read as the degree sign of this bearing. */
  | { kind: 'read-as-degree'; mark: string; bearing: string }
  /** A curve given only by its chord: drawn as a straight line along the chord, and the area leaves out the curve's bulge. */
  | { kind: 'curve-chord-only' }
  /** A curve's figures disagree with each other: the drawn curve uses the radius and the first of central angle, arc, chord. */
  | { kind: 'curve-figures-differ'; what: 'arc' | 'chord'; givenFt: number; drawnFt: number }
  /** A curve given by radius and chord: the shorter of the two arcs on that chord was taken. */
  | { kind: 'curve-minor-arc' }
  /** A curve with no chord bearing: taken to continue in the direction of the call before it. */
  | { kind: 'curve-tangent' };

export interface LineCall {
  kind: 'line';
  bearing: Bearing;
  distanceFt: number;
  /** Where the call is in the typed text; null for a call made by a shape. */
  span: TextSpan | null;
  notes: CallNote[];
}

export interface CurveCall {
  kind: 'curve';
  radiusFt: number;
  /** The central angle, more than 0 and less than 360 degrees. */
  deltaDeg: number;
  /** Which way the curve turns as it is walked: its center is on that side. */
  turn: Turn;
  /** The direction of the straight line from its start to its end. */
  chord: Bearing;
  span: TextSpan | null;
  notes: CallNote[];
}

export type Call = LineCall | CurveCall;

/** A curve's chord length in feet. */
export function chordFt(c: CurveCall): number {
  return 2 * c.radiusFt * Math.sin((c.deltaDeg * Math.PI) / 360);
}

/** A curve's arc length in feet. */
export function arcFt(c: CurveCall): number {
  return (c.radiusFt * c.deltaDeg * Math.PI) / 180;
}

/** The length of a call as walked: the arc for a curve. */
export function callLengthFt(c: Call): number {
  return c.kind === 'line' ? c.distanceFt : arcFt(c);
}

/** The direction of the straight line from a call's start to its end. */
export function callAzimuthDeg(c: Call): number {
  return c.kind === 'line' ? c.bearing.azimuthDeg : c.chord.azimuthDeg;
}

/** The direction a walker faces at the end of a call: for a curve, its tangent there. */
export function endTangentDeg(c: Call): number {
  if (c.kind === 'line') return c.bearing.azimuthDeg;
  const half = c.deltaDeg / 2;
  return normalizeDeg(c.chord.azimuthDeg + (c.turn === 'right' ? half : -half));
}

/** An angle in degrees put into 0 up to 360. */
export function normalizeDeg(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  return d === 360 ? 0 : d;
}

/** An angle in degrees put into -180 up to 180. */
export function signedDeg(deg: number): number {
  const d = normalizeDeg(deg);
  return d > 180 ? d - 360 : d;
}

/** A plain bearing made by the app (a shape's side, a chord worked out from a tangent). */
export function computedBearing(azimuthDeg: number): Bearing {
  const az = normalizeDeg(azimuthDeg);
  return { azimuthDeg: az, form: 'computed', text: quadrantText(az) };
}

/**
 * An azimuth written as a quadrant bearing to the nearest second, such as
 * N 89°30'15" E. Due directions are written as words.
 */
export function quadrantText(azimuthDeg: number): string {
  let totalSec = Math.round(normalizeDeg(azimuthDeg) * 3600);
  if (totalSec === 360 * 3600) totalSec = 0;
  const az = totalSec / 3600;
  if (totalSec === 0) return 'North';
  if (totalSec === 90 * 3600) return 'East';
  if (totalSec === 180 * 3600) return 'South';
  if (totalSec === 270 * 3600) return 'West';
  let ns: 'N' | 'S';
  let ew: 'E' | 'W';
  let angleSec: number;
  if (az < 90) [ns, ew, angleSec] = ['N', 'E', totalSec];
  else if (az < 180) [ns, ew, angleSec] = ['S', 'E', 180 * 3600 - totalSec];
  else if (az < 270) [ns, ew, angleSec] = ['S', 'W', totalSec - 180 * 3600];
  else [ns, ew, angleSec] = ['N', 'W', 360 * 3600 - totalSec];
  const d = Math.floor(angleSec / 3600);
  const m = Math.floor((angleSec % 3600) / 60);
  const s = angleSec % 60;
  return `${ns} ${d}°${String(m).padStart(2, '0')}'${String(s).padStart(2, '0')}" ${ew}`;
}
