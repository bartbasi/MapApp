// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the sketch screens' forms need, kept out of the screens so it can be
// tested: reading a typed size, angle or bearing; making a sketch's source
// from a form; putting a corrected call back into the typed text; and which
// corners of a figure the user can stand on or point toward.

import { findBearings } from './bearing-parse';
import type { AliquotStep } from './aliquot';
import { type CornerRef, type SketchSource } from './saved-sketch';
import { fourSidedCalls, rectangleCalls, type FrontCorner } from './shapes';
import { maskedText, tokenize } from './tokens';
import type { TextSpan } from './calls';

/** A typed length in feet: "66", "66.5", "1,320", "66 ft", "66'". Null if it is not a length over 0. */
export function readFeet(text: string): number | null {
  const m = /^\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(?:ft\.?|feet|foot|')?\s*$/i.exec(text);
  if (!m) return null;
  const n = Number(m[1]!.replace(/,/g, '') + (m[2] ?? ''));
  return Number.isFinite(n) && n > 0 && n < 100_000 ? n : null;
}

/** A typed angle in degrees, with minutes and seconds if given: "90", "89.5", "89°30'", "89 30". Null if not read. */
export function readDegrees(text: string): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(?:°|deg(?:rees)?)?\s*(?:(\d+(?:\.\d+)?)\s*(?:'|′|min(?:utes)?)?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|″|sec(?:onds)?)?)?)?\s*$/i.exec(text);
  if (!m) return null;
  const d = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const sec = m[3] ? Number(m[3]) : 0;
  if (min >= 60 || sec >= 60) return null;
  if (m[2] && m[1]!.includes('.')) return null;
  return d + min / 60 + sec / 3600;
}

export type TypedBearing = { ok: true; deg: number } | { ok: false; message: string };

/**
 * The direction of a line as typed: a bearing such as N 89°30' E, a due
 * direction (East), or degrees clockwise from north (90). Read by the same
 * reader as a description's calls.
 */
export function readTypedBearing(text: string): TypedBearing {
  const t = text.trim();
  if (!t) return { ok: false, message: 'Type the bearing, such as N 89°30\' E, or a number of degrees from north, such as 90.' };
  const plain = readDegrees(t);
  if (plain !== null) return plain < 360 ? { ok: true, deg: plain } : { ok: false, message: 'Degrees from north must be less than 360.' };
  const hits = findBearings(t, tokenize(maskedText(t)));
  const first = hits[0];
  if (first?.kind === 'bearing' && hits.length === 1) return { ok: true, deg: first.bearing.azimuthDeg };
  if (first?.kind === 'vague') return { ok: false, message: `“${first.word}” is a general direction. Type the bearing, such as N 89°30' E.` };
  return { ok: false, message: 'This is not a bearing the app can read. Type it as N 89°30\' E, or as degrees from north, such as 90.' };
}

/** A shape form as the user filled it in: every field as typed. */
export interface ShapeForm {
  shape: 'rectangle' | 'four-sided';
  frontage: string;
  depth: string;
  front: string;
  right: string;
  back: string;
  left: string;
  /** The angle inside the lot at the front left corner. */
  angle: string;
  start: FrontCorner;
  /** The front line's direction: set on the ground (pointing or a second corner), or typed. */
  direction: 'ground' | 'typed';
  bearing: string;
}

export const EMPTY_SHAPE_FORM: ShapeForm = {
  shape: 'rectangle',
  frontage: '',
  depth: '',
  front: '',
  right: '',
  back: '',
  left: '',
  angle: '90',
  start: 'front-left',
  direction: 'ground',
  bearing: '',
};

export type ShapeField = 'frontage' | 'depth' | 'front' | 'right' | 'back' | 'left' | 'angle' | 'bearing' | 'shape';

export type ShapeResult = { ok: true; source: SketchSource } | { ok: false; errors: Partial<Record<ShapeField, string>> };

const NEED_FEET = 'Type a length in feet, such as 66 or 132.5.';

/** The source a shape form describes, or what is wrong with each field. */
export function shapeFromForm(f: ShapeForm): ShapeResult {
  const errors: Partial<Record<ShapeField, string>> = {};
  const feet = (k: ShapeField, v: string) => {
    const n = readFeet(v);
    if (n === null) errors[k] = NEED_FEET;
    return n ?? 0;
  };
  let frontBearingDeg: number | null = null;
  if (f.direction === 'typed') {
    const b = readTypedBearing(f.bearing);
    if (b.ok) frontBearingDeg = b.deg;
    else errors.bearing = b.message;
  }
  if (f.shape === 'rectangle') {
    const rectangle = { frontageFt: feet('frontage', f.frontage), depthFt: feet('depth', f.depth), frontBearingDeg, start: f.start };
    if (Object.keys(errors).length > 0) return { ok: false, errors };
    return { ok: true, source: { kind: 'rectangle', rectangle } };
  }
  const angle = readDegrees(f.angle);
  if (angle === null || !(angle > 0 && angle < 180)) errors.angle = 'Type the angle in degrees, more than 0 and less than 180. A square corner is 90.';
  const fourSided = {
    frontFt: feet('front', f.front),
    rightFt: feet('right', f.right),
    backFt: feet('back', f.back),
    leftFt: feet('left', f.left),
    frontLeftAngleDeg: angle ?? 90,
    frontBearingDeg,
    start: f.start,
  };
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const made = fourSidedCalls(fourSided);
  if (!made.ok) return { ok: false, errors: { shape: 'These four sides and this angle do not make a lot: the back and the right side cannot meet. Check the sizes, or type the lot as a description.' } };
  return { ok: true, source: { kind: 'four-sided', fourSided } };
}

/** A form filled in from a saved shape, for editing. */
export function formFromShape(source: SketchSource): ShapeForm {
  const num = (n: number) => String(Math.round(n * 100) / 100);
  const dir = (b: number | null) => (b === null ? { direction: 'ground' as const, bearing: '' } : { direction: 'typed' as const, bearing: num(b) });
  if (source.kind === 'rectangle') {
    const r = source.rectangle;
    return { ...EMPTY_SHAPE_FORM, shape: 'rectangle', frontage: num(r.frontageFt), depth: num(r.depthFt), start: r.start, ...dir(r.frontBearingDeg) };
  }
  if (source.kind === 'four-sided') {
    const s = source.fourSided;
    return {
      ...EMPTY_SHAPE_FORM,
      shape: 'four-sided',
      front: num(s.frontFt),
      right: num(s.rightFt),
      back: num(s.backFt),
      left: num(s.leftFt),
      angle: num(s.frontLeftAngleDeg),
      start: s.start,
      ...dir(s.frontBearingDeg),
    };
  }
  return { ...EMPTY_SHAPE_FORM };
}

/** True when a shape's sizes still make a figure (rectangleCalls and fourSidedCalls agree). */
export function shapeDrawable(source: SketchSource): boolean {
  if (source.kind === 'rectangle') return rectangleCalls(source.rectangle).ok;
  if (source.kind === 'four-sided') return fourSidedCalls(source.fourSided).ok;
  return true;
}

/** The typed text with one call's text replaced, for correcting a call in place. */
export function replaceSpan(text: string, span: TextSpan, replacement: string): string {
  return text.slice(0, span.start) + replacement + text.slice(span.end);
}

/** The corners the user may stand on: every corner of the figure, and the commencement point if the description has one. */
export function cornerRefs(source: SketchSource): CornerRef[] {
  switch (source.kind) {
    case 'description':
      return [...source.calls.map((_, i) => i), ...(source.ties.length > 0 ? (['commencement'] as const) : [])];
    case 'rectangle':
    case 'four-sided':
      return [0, 1, 2, 3];
    case 'aliquot':
      return [];
  }
}

/**
 * The corner a pointed-at spot lies toward, from the corner stood on: along
 * the front line for a rectangle or four-sided lot (to the other front
 * corner), and along the line that leaves the corner for a description.
 */
export function aimToward(source: SketchSource, anchor: CornerRef): CornerRef {
  if (source.kind === 'rectangle' || source.kind === 'four-sided') {
    const start = source.kind === 'rectangle' ? source.rectangle.start : source.fourSided.start;
    // Corner 0 is the start corner; the calls go front left, front right, back right, back left.
    const frontLeft = start === 'front-left' ? 0 : 3;
    const frontRight = start === 'front-left' ? 1 : 0;
    if (anchor === frontLeft) return frontRight;
    if (anchor === frontRight) return frontLeft;
    return anchor === 'commencement' ? 0 : (anchor + 1) % 4;
  }
  if (source.kind === 'description') {
    if (anchor === 'commencement') return 0;
    return (anchor + 1) % Math.max(1, source.calls.length);
  }
  return 0;
}

/** A sensible second corner to mark first: the one halfway round the figure from the anchor, farthest from it on a plain lot. */
export function farCorner(source: SketchSource, anchor: CornerRef): CornerRef {
  const n = cornerRefs(source).filter((r) => r !== 'commencement').length;
  if (n < 2) return 0;
  if (anchor === 'commencement') return 0;
  return (anchor + Math.floor(n / 2)) % n;
}

/** The largest number of steps a part can be picked down to: a quarter of a quarter of a quarter of a quarter is 2.5 acres. */
export const MAX_PART_STEPS = 4;

/** Halves and quarters only: strips are not offered yet (D41). */
export const PART_CHOICES: AliquotStep[] = [
  { kind: 'quarter', which: 'nw' },
  { kind: 'quarter', which: 'ne' },
  { kind: 'quarter', which: 'sw' },
  { kind: 'quarter', which: 'se' },
  { kind: 'half', which: 'n' },
  { kind: 'half', which: 's' },
  { kind: 'half', which: 'w' },
  { kind: 'half', which: 'e' },
];

/**
 * Where a part lies in its section, as a box with the section running 0 to
 * 1 each way from the south-west corner, for the small drawing that shows
 * the part picked. A regular section is assumed: it is a drawing, not the
 * ground.
 */
export function partBox(steps: readonly AliquotStep[]): { x: number; y: number; w: number; h: number } {
  let x = 0;
  let y = 0;
  let w = 1;
  let h = 1;
  for (const s of steps) {
    if (s.kind === 'quarter') {
      w /= 2;
      h /= 2;
      if (s.which === 'ne' || s.which === 'se') x += w;
      if (s.which === 'ne' || s.which === 'nw') y += h;
    } else if (s.kind === 'half') {
      if (s.which === 'n' || s.which === 's') {
        h /= 2;
        if (s.which === 'n') y += h;
      } else {
        w /= 2;
        if (s.which === 'e') x += w;
      }
    }
  }
  return { x, y, w, h };
}
