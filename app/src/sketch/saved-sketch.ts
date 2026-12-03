// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A sketch as plain data, to keep on the device and draw again: what the
// user typed, the calls read from it (so a later change to the reader never
// moves a saved sketch), the points on the ground with their accuracy and
// time, and the options. It goes to JSON and back unchanged.
//
// parseSavedSketch is strict: a wrong type, a missing or unknown field, a
// number out of range or a corner that is not in the figure is refused, with
// every reason listed. A saved sketch from a later version of the format is
// refused too, rather than drawn wrongly.

import type { Bearing, BearingForm, Call, CallNote, TextSpan } from './calls';
import type { AliquotStep, Quad } from './aliquot';
import { fourSidedCalls, rectangleCalls, type FourSidedSpec, type RectangleSpec } from './shapes';

export const SKETCH_FORMAT = 'mapapp-sketch';
export const SKETCH_VERSION = 1;

/** A point on the ground the user gave: a GPS fix or a tap on the map. */
export interface GroundPoint {
  lng: number;
  lat: number;
  /** Meters, as the phone reports it (the true point is inside about two times in three); null for a tapped point. */
  accuracyM: number | null;
  source: 'gps' | 'tap';
  /** When it was taken, as an ISO 8601 time; null if not known. */
  time: string | null;
}

/** A corner of the figure: its index (0 is the first corner of the boundary), or where the description commences. */
export type CornerRef = number | 'commencement';

export type SketchSource =
  | { kind: 'description'; text: string; calls: Call[]; ties: Call[] }
  | { kind: 'rectangle'; rectangle: RectangleSpec }
  | { kind: 'four-sided'; fourSided: FourSidedSpec }
  | { kind: 'aliquot'; text: string; steps: AliquotStep[]; outer: AliquotStep[]; corners: Quad<GroundPoint> };

export interface SketchPlacement {
  anchor: { corner: CornerRef; at: GroundPoint };
  /** A second corner found on the ground; the figure is turned to it. */
  second: { corner: CornerRef; at: GroundPoint } | null;
  /**
   * A spot the user pointed at: the line from the anchor corner toward the
   * corner named runs toward it ("the front line runs toward where I tap").
   * It sets the figure's direction only, never its size. Ignored when there
   * is a second point.
   */
  aim: { toward: CornerRef; at: GroundPoint } | null;
  /** With no second point and no aim: a turn the user set by hand, in degrees clockwise (0 by default). */
  rotationDeg: number;
}

export type BearingBasis = 'not-stated' | 'true' | 'magnetic' | 'grid' | 'assumed';

export interface SketchOptions {
  /** Draw the description as written, or adjusted by the compass rule so it closes. */
  figure: 'as-written' | 'adjusted';
  /** Stretch the figure so the second corner lands on the second point. Off by default. */
  scaleToSecond: boolean;
  /** What the description says its bearings are referred to. */
  bearingBasis: BearingBasis;
  /** With one anchor, how far the description's north may be from true, in degrees, for the uncertainty. */
  turnAllowanceDeg: number;
}

export interface SavedSketch {
  format: typeof SKETCH_FORMAT;
  version: typeof SKETCH_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  source: SketchSource;
  /** Null until the sketch is placed; always null for aliquot parts, whose corners are on the ground already. */
  placement: SketchPlacement | null;
  options: SketchOptions;
}

export const DEFAULT_OPTIONS: SketchOptions = { figure: 'as-written', scaleToSecond: false, bearingBasis: 'not-stated', turnAllowanceDeg: 1 };

export function serializeSketch(s: SavedSketch): string {
  return JSON.stringify(s);
}

export type SketchParse = { ok: true; sketch: SavedSketch } | { ok: false; errors: string[] };

/** Reads a saved sketch from JSON text or an already parsed value. */
export function parseSavedSketch(input: unknown): SketchParse {
  let value = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch {
      return { ok: false, errors: ['not JSON'] };
    }
  }
  const errors = validateSketch(value);
  return errors.length === 0 ? { ok: true, sketch: value as SavedSketch } : { ok: false, errors };
}

type Obj = Record<string, unknown>;

class Checker {
  readonly errors: string[] = [];

  fail(path: string, why: string): void {
    this.errors.push(`${path}: ${why}`);
  }

  obj(v: unknown, path: string, keys: readonly string[]): v is Obj {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) {
      this.fail(path, 'not an object');
      return false;
    }
    for (const k of Object.keys(v)) if (!keys.includes(k)) this.fail(`${path}.${k}`, 'unknown field');
    for (const k of keys) if (!(k in v)) this.fail(`${path}.${k}`, 'missing');
    return true;
  }

  num(v: unknown, path: string, ok: (n: number) => boolean, range: string): boolean {
    if (typeof v !== 'number' || !Number.isFinite(v) || !ok(v)) {
      this.fail(path, `not a number ${range}`);
      return false;
    }
    return true;
  }

  str(v: unknown, path: string): v is string {
    if (typeof v !== 'string') {
      this.fail(path, 'not text');
      return false;
    }
    return true;
  }

  oneOf<T extends string>(v: unknown, path: string, options: readonly T[]): v is T {
    if (typeof v !== 'string' || !options.includes(v as T)) {
      this.fail(path, `not one of ${options.join(', ')}`);
      return false;
    }
    return true;
  }

  time(v: unknown, path: string): void {
    if (!this.str(v, path)) return;
    if (!/^\d{4}-\d{2}-\d{2}T/.test(v) || Number.isNaN(Date.parse(v))) this.fail(path, 'not an ISO 8601 time');
  }

  arr(v: unknown, path: string): v is unknown[] {
    if (!Array.isArray(v)) {
      this.fail(path, 'not a list');
      return false;
    }
    return true;
  }
}

const FORMS: readonly BearingForm[] = ['quadrant', 'due', 'azimuth', 'computed'];
const positive = (n: number) => n > 0;

function checkBearing(c: Checker, v: unknown, path: string): void {
  if (!c.obj(v, path, ['azimuthDeg', 'form', 'text'])) return;
  const b = v as unknown as Bearing;
  c.num(b.azimuthDeg, `${path}.azimuthDeg`, (n) => n >= 0 && n < 360, 'from 0 up to 360');
  c.oneOf(b.form, `${path}.form`, FORMS);
  c.str(b.text, `${path}.text`);
}

function checkSpan(c: Checker, v: unknown, path: string): void {
  if (v === null) return;
  if (!c.obj(v, path, ['start', 'end'])) return;
  const s = v as unknown as TextSpan;
  const isIndex = (n: number) => Number.isInteger(n) && n >= 0;
  c.num(s.start, `${path}.start`, isIndex, 'that is a whole number from 0');
  c.num(s.end, `${path}.end`, (n) => isIndex(n) && n >= s.start, 'that is a whole number not before start');
}

const NOTE_FIELDS: Record<CallNote['kind'], string[]> = {
  'assumed-feet': [],
  'more-or-less': [],
  'other-distance': ['text'],
  'left-out': ['text'],
  'read-as-degree': ['mark', 'bearing'],
  'curve-chord-only': [],
  'curve-figures-differ': ['what', 'givenFt', 'drawnFt'],
  'curve-minor-arc': [],
  'curve-tangent': [],
};

function checkNotes(c: Checker, v: unknown, path: string): void {
  if (!c.arr(v, path)) return;
  v.forEach((n, i) => {
    const p = `${path}[${i}]`;
    if (typeof n !== 'object' || n === null) {
      c.fail(p, 'not an object');
      return;
    }
    const kind = (n as Obj)['kind'];
    if (!c.oneOf(kind, `${p}.kind`, Object.keys(NOTE_FIELDS) as CallNote['kind'][])) return;
    if (!c.obj(n, p, ['kind', ...NOTE_FIELDS[kind]])) return;
    const o = n as Obj;
    if (kind === 'other-distance' || kind === 'left-out') c.str(o['text'], `${p}.text`);
    if (kind === 'read-as-degree') {
      c.str(o['mark'], `${p}.mark`);
      c.str(o['bearing'], `${p}.bearing`);
    }
    if (kind === 'curve-figures-differ') {
      c.oneOf(o['what'], `${p}.what`, ['arc', 'chord']);
      c.num(o['givenFt'], `${p}.givenFt`, positive, 'over 0');
      c.num(o['drawnFt'], `${p}.drawnFt`, positive, 'over 0');
    }
  });
}

function checkCall(c: Checker, v: unknown, path: string): void {
  if (typeof v !== 'object' || v === null) {
    c.fail(path, 'not an object');
    return;
  }
  const kind = (v as Obj)['kind'];
  if (kind === 'line') {
    if (!c.obj(v, path, ['kind', 'bearing', 'distanceFt', 'span', 'notes'])) return;
    const o = v as Obj;
    checkBearing(c, o['bearing'], `${path}.bearing`);
    c.num(o['distanceFt'], `${path}.distanceFt`, positive, 'over 0');
    checkSpan(c, o['span'], `${path}.span`);
    checkNotes(c, o['notes'], `${path}.notes`);
  } else if (kind === 'curve') {
    if (!c.obj(v, path, ['kind', 'radiusFt', 'deltaDeg', 'turn', 'chord', 'span', 'notes'])) return;
    const o = v as Obj;
    c.num(o['radiusFt'], `${path}.radiusFt`, positive, 'over 0');
    c.num(o['deltaDeg'], `${path}.deltaDeg`, (n) => n > 0 && n < 360, 'over 0 and under 360');
    c.oneOf(o['turn'], `${path}.turn`, ['left', 'right']);
    checkBearing(c, o['chord'], `${path}.chord`);
    checkSpan(c, o['span'], `${path}.span`);
    checkNotes(c, o['notes'], `${path}.notes`);
  } else c.fail(`${path}.kind`, 'not line or curve');
}

function checkCalls(c: Checker, v: unknown, path: string): number {
  if (!c.arr(v, path)) return 0;
  v.forEach((x, i) => checkCall(c, x, `${path}[${i}]`));
  return v.length;
}

function checkGroundPoint(c: Checker, v: unknown, path: string): void {
  if (!c.obj(v, path, ['lng', 'lat', 'accuracyM', 'source', 'time'])) return;
  const o = v as Obj;
  c.num(o['lng'], `${path}.lng`, (n) => n >= -180 && n <= 180, 'from -180 to 180');
  c.num(o['lat'], `${path}.lat`, (n) => n >= -90 && n <= 90, 'from -90 to 90');
  if (o['accuracyM'] !== null) c.num(o['accuracyM'], `${path}.accuracyM`, (n) => n >= 0, 'from 0, or null');
  c.oneOf(o['source'], `${path}.source`, ['gps', 'tap']);
  if (o['time'] !== null) c.time(o['time'], `${path}.time`);
}

function checkStep(c: Checker, v: unknown, path: string): void {
  if (typeof v !== 'object' || v === null) {
    c.fail(path, 'not an object');
    return;
  }
  const o = v as Obj;
  if (o['kind'] === 'quarter') {
    if (c.obj(v, path, ['kind', 'which'])) c.oneOf(o['which'], `${path}.which`, ['ne', 'nw', 'sw', 'se']);
  } else if (o['kind'] === 'half') {
    if (c.obj(v, path, ['kind', 'which'])) c.oneOf(o['which'], `${path}.which`, ['n', 's', 'e', 'w']);
  } else if (o['kind'] === 'strip') {
    const by = 'feet' in o ? 'feet' : 'acres';
    if (!c.obj(v, path, ['kind', 'side', by])) return;
    c.oneOf(o['side'], `${path}.side`, ['n', 's', 'e', 'w']);
    c.num(o[by], `${path}.${by}`, positive, 'over 0');
  } else c.fail(`${path}.kind`, 'not quarter, half or strip');
}

function checkSteps(c: Checker, v: unknown, path: string): v is AliquotStep[] {
  if (!c.arr(v, path)) return false;
  v.forEach((x, i) => checkStep(c, x, `${path}[${i}]`));
  return true;
}

/** A shape's front bearing: a direction, or null when the direction is set on the ground (an aim or a second corner). */
function checkFrontBearing(c: Checker, v: unknown, path: string): void {
  if (v !== null) c.num(v, path, (n) => n >= 0 && n < 360, 'from 0 up to 360, or null');
}

function checkRectangle(c: Checker, v: unknown, path: string): void {
  if (!c.obj(v, path, ['frontageFt', 'depthFt', 'frontBearingDeg', 'start'])) return;
  const o = v as Obj;
  c.num(o['frontageFt'], `${path}.frontageFt`, positive, 'over 0');
  c.num(o['depthFt'], `${path}.depthFt`, positive, 'over 0');
  checkFrontBearing(c, o['frontBearingDeg'], `${path}.frontBearingDeg`);
  c.oneOf(o['start'], `${path}.start`, ['front-left', 'front-right']);
}

function checkFourSided(c: Checker, v: unknown, path: string): void {
  if (!c.obj(v, path, ['frontFt', 'rightFt', 'backFt', 'leftFt', 'frontLeftAngleDeg', 'frontBearingDeg', 'start'])) return;
  const o = v as Obj;
  for (const k of ['frontFt', 'rightFt', 'backFt', 'leftFt']) c.num(o[k], `${path}.${k}`, positive, 'over 0');
  c.num(o['frontLeftAngleDeg'], `${path}.frontLeftAngleDeg`, (n) => n > 0 && n < 180, 'over 0 and under 180');
  checkFrontBearing(c, o['frontBearingDeg'], `${path}.frontBearingDeg`);
  c.oneOf(o['start'], `${path}.start`, ['front-left', 'front-right']);
}

/** The corners a placement may name, for a source: how many boundary corners, and whether there is a commencement point. */
function cornersOf(source: Obj): { count: number; commencement: boolean } | null {
  switch (source['kind']) {
    case 'description':
      return { count: Array.isArray(source['calls']) ? source['calls'].length : 0, commencement: Array.isArray(source['ties']) && source['ties'].length > 0 };
    case 'rectangle':
    case 'four-sided':
      return { count: shapeDraws(source) ? 4 : 0, commencement: false };
    default:
      return null;
  }
}

/** A shape whose sizes make a lot; one that does not has no corners to place on. */
function shapeDraws(source: Obj): boolean {
  try {
    const made = source['kind'] === 'rectangle' ? rectangleCalls(source['rectangle'] as RectangleSpec) : fourSidedCalls(source['fourSided'] as FourSidedSpec);
    return made.ok;
  } catch {
    return false;
  }
}

function checkCorner(c: Checker, v: unknown, path: string, corners: { count: number; commencement: boolean }): void {
  if (v === 'commencement') {
    if (!corners.commencement) c.fail(path, 'the description has no commencement point');
    return;
  }
  if (corners.count === 0) {
    c.fail(path, 'the figure has no corners: it cannot be drawn');
    return;
  }
  c.num(v, path, (n) => Number.isInteger(n) && n >= 0 && n < corners.count, `that is a corner of the figure (0 to ${corners.count - 1})`);
}

function checkSource(c: Checker, v: unknown, path: string): void {
  if (typeof v !== 'object' || v === null) {
    c.fail(path, 'not an object');
    return;
  }
  const o = v as Obj;
  switch (o['kind']) {
    case 'description':
      if (!c.obj(v, path, ['kind', 'text', 'calls', 'ties'])) return;
      c.str(o['text'], `${path}.text`);
      if (checkCalls(c, o['calls'], `${path}.calls`) < 2) c.fail(`${path}.calls`, 'fewer than 2 calls');
      checkCalls(c, o['ties'], `${path}.ties`);
      return;
    case 'rectangle':
      if (c.obj(v, path, ['kind', 'rectangle'])) checkRectangle(c, o['rectangle'], `${path}.rectangle`);
      return;
    case 'four-sided':
      if (c.obj(v, path, ['kind', 'fourSided'])) checkFourSided(c, o['fourSided'], `${path}.fourSided`);
      return;
    case 'aliquot': {
      if (!c.obj(v, path, ['kind', 'text', 'steps', 'outer', 'corners'])) return;
      c.str(o['text'], `${path}.text`);
      const stepsOk = checkSteps(c, o['steps'], `${path}.steps`);
      const outerOk = checkSteps(c, o['outer'], `${path}.outer`);
      if (stepsOk && (o['steps'] as unknown[]).length === 0) c.fail(`${path}.steps`, 'empty');
      if (stepsOk && outerOk) {
        const steps = o['steps'] as unknown[];
        const outer = o['outer'] as unknown[];
        if (outer.length > steps.length || outer.some((s, i) => JSON.stringify(s) !== JSON.stringify(steps[i]))) c.fail(`${path}.outer`, 'not the start of steps');
      }
      if (c.obj(o['corners'], `${path}.corners`, ['ne', 'nw', 'sw', 'se'])) {
        for (const k of ['ne', 'nw', 'sw', 'se']) checkGroundPoint(c, (o['corners'] as Obj)[k], `${path}.corners.${k}`);
      }
      return;
    }
    default:
      c.fail(`${path}.kind`, 'not description, rectangle, four-sided or aliquot');
  }
}

/** Every reason a value is not a valid saved sketch; empty when it is one. */
export function validateSketch(v: unknown): string[] {
  const c = new Checker();
  if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
    const o = v as Obj;
    if (o['format'] !== SKETCH_FORMAT) return [`format: not ${SKETCH_FORMAT}`];
    if (o['version'] !== SKETCH_VERSION) return [`version: ${String(o['version'])} is not ${SKETCH_VERSION}; this app cannot read it`];
  }
  if (!c.obj(v, 'sketch', ['format', 'version', 'id', 'name', 'createdAt', 'updatedAt', 'source', 'placement', 'options'])) return c.errors;
  const o = v as Obj;
  if (c.str(o['id'], 'sketch.id') && o['id'].length === 0) c.fail('sketch.id', 'empty');
  c.str(o['name'], 'sketch.name');
  c.time(o['createdAt'], 'sketch.createdAt');
  c.time(o['updatedAt'], 'sketch.updatedAt');
  checkSource(c, o['source'], 'sketch.source');
  if (c.obj(o['options'], 'sketch.options', ['figure', 'scaleToSecond', 'bearingBasis', 'turnAllowanceDeg'])) {
    const p = o['options'] as Obj;
    c.oneOf(p['figure'], 'sketch.options.figure', ['as-written', 'adjusted']);
    if (typeof p['scaleToSecond'] !== 'boolean') c.fail('sketch.options.scaleToSecond', 'not true or false');
    c.oneOf(p['bearingBasis'], 'sketch.options.bearingBasis', ['not-stated', 'true', 'magnetic', 'grid', 'assumed']);
    c.num(p['turnAllowanceDeg'], 'sketch.options.turnAllowanceDeg', (n) => n >= 0 && n <= 45, 'from 0 to 45');
  }
  const source = o['source'];
  if (o['placement'] !== null && typeof source === 'object' && source !== null) {
    const corners = cornersOf(source as Obj);
    if (!corners) c.fail('sketch.placement', 'must be null for an aliquot part');
    else if (c.obj(o['placement'], 'sketch.placement', ['anchor', 'second', 'aim', 'rotationDeg'])) {
      const p = o['placement'] as Obj;
      if (c.obj(p['anchor'], 'sketch.placement.anchor', ['corner', 'at'])) {
        checkCorner(c, (p['anchor'] as Obj)['corner'], 'sketch.placement.anchor.corner', corners);
        checkGroundPoint(c, (p['anchor'] as Obj)['at'], 'sketch.placement.anchor.at');
      }
      if (p['second'] !== null && c.obj(p['second'], 'sketch.placement.second', ['corner', 'at'])) {
        const s = p['second'] as Obj;
        checkCorner(c, s['corner'], 'sketch.placement.second.corner', corners);
        checkGroundPoint(c, s['at'], 'sketch.placement.second.at');
        if (s['corner'] === (p['anchor'] as Obj | null)?.['corner']) c.fail('sketch.placement.second.corner', 'the same corner as the anchor');
      }
      if (p['aim'] !== null && p['aim'] !== undefined && c.obj(p['aim'], 'sketch.placement.aim', ['toward', 'at'])) {
        const a = p['aim'] as Obj;
        checkCorner(c, a['toward'], 'sketch.placement.aim.toward', corners);
        checkGroundPoint(c, a['at'], 'sketch.placement.aim.at');
        if (a['toward'] === (p['anchor'] as Obj | null)?.['corner']) c.fail('sketch.placement.aim.toward', 'the same corner as the anchor');
      }
      c.num(p['rotationDeg'], 'sketch.placement.rotationDeg', (n) => n >= -180 && n <= 180, 'from -180 to 180');
    }
  }
  return c.errors;
}
