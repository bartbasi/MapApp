// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A waypoint as plain data, to keep on the device and draw again (D9, D45):
// a spot the user marked, with a type, a name, notes, a color and an optional
// photo. It goes to JSON and back unchanged.
//
// parseWaypoint is strict, like the sketch reader: a wrong type, a missing or
// unknown field or a number out of range is refused, with every reason
// listed. A waypoint from a later version of the format is refused too,
// rather than shown wrongly. The store still lists such a document, so the
// user can delete it.
//
// The photo itself is not in the document. It is a file kept by the
// platform's photo store (platform/photos.ts), named by `photo.id`.

import { Checker } from '../util/checker';

export const WAYPOINT_FORMAT = 'mapapp-waypoint';
export const WAYPOINT_VERSION = 1;

/**
 * The types the user picks from. "corner" is a property corner or a
 * surveyor's marker, for the owner's own use (D34); the next four are the
 * brief's; "custom" carries the user's own word for it in `customType`.
 */
export const WAYPOINT_TYPES = ['corner', 'trail-camera', 'tree-stand', 'parking', 'sighting', 'custom'] as const;
export type WaypointType = (typeof WAYPOINT_TYPES)[number];

/** The colors the user picks from, by name. The map style gives each its exact color. */
export const WAYPOINT_COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'white'] as const;
export type WaypointColor = (typeof WAYPOINT_COLORS)[number];

/** Where a waypoint's position came from: the phone's GPS, a spot picked on the map, or an imported file. */
export const POSITION_SOURCES = ['gps', 'map', 'import'] as const;
export type PositionSource = (typeof POSITION_SOURCES)[number];

export const MAX_NAME = 80;
export const MAX_CUSTOM_TYPE = 40;
export const MAX_NOTES = 4000;

export interface WaypointPosition {
  lng: number;
  lat: number;
  /** Meters, as the phone reported it (the true point is inside about two times in three); null when not from GPS or not known. */
  accuracyM: number | null;
  /** Meters above sea level as a file gave it; null when not known. The app does not measure it. */
  elevationM: number | null;
  source: PositionSource;
  /** When the position was taken, as an ISO 8601 time; null if not known. */
  time: string | null;
}

export interface WaypointPhoto {
  /** The photo's name in the photo store. */
  id: string;
  /** Size of the stored picture in pixels. */
  width: number;
  height: number;
}

export interface Waypoint {
  format: typeof WAYPOINT_FORMAT;
  version: typeof WAYPOINT_VERSION;
  id: string;
  /** May be empty; the screens then show the type's name. */
  name: string;
  type: WaypointType;
  /** The user's own word for a "custom" waypoint; empty for every other type. */
  customType: string;
  notes: string;
  color: WaypointColor;
  at: WaypointPosition;
  photo: WaypointPhoto | null;
  /**
   * The wind directions that are good for this spot, as compass sectors
   * (wind/compass.ts: 0 is north, 4 east, 8 south, 12 west), each once, in
   * order. A wind is named for where it blows from. Empty when none is
   * marked, which is the usual case for anything but a stand.
   */
  goodWinds: number[];
  createdAt: string;
  updatedAt: string;
}

/** The color a new waypoint of each type starts with. */
export const DEFAULT_COLOR: Record<WaypointType, WaypointColor> = {
  corner: 'pink',
  'trail-camera': 'yellow',
  'tree-stand': 'orange',
  parking: 'blue',
  sighting: 'green',
  custom: 'red',
};

/** A new waypoint at a position, with nothing typed yet. */
export function newWaypoint(id: string, at: WaypointPosition, type: WaypointType, now: Date): Waypoint {
  const t = now.toISOString();
  return {
    format: WAYPOINT_FORMAT,
    version: WAYPOINT_VERSION,
    id,
    name: '',
    type,
    customType: '',
    notes: '',
    color: DEFAULT_COLOR[type],
    at,
    photo: null,
    goodWinds: [],
    createdAt: t,
    updatedAt: t,
  };
}

export function serializeWaypoint(w: Waypoint): string {
  return JSON.stringify(w);
}

export type WaypointParse = { ok: true; waypoint: Waypoint } | { ok: false; errors: string[] };

/** Reads a waypoint from JSON text or an already parsed value. */
export function parseWaypoint(input: unknown): WaypointParse {
  let value = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch {
      return { ok: false, errors: ['not JSON'] };
    }
  }
  const errors = validateWaypoint(value);
  return errors.length === 0 ? { ok: true, waypoint: value as Waypoint } : { ok: false, errors };
}

const ID_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

/** True for a code point no field may hold: a control character, half of a surrogate pair, or one of the two "not a character" values. */
function badCodePoint(c: number, multiline: boolean): boolean {
  if (c === 0x7f || (c < 0x20 && !(multiline && (c === 0x0a || c === 0x09)))) return true;
  return (c >= 0xd800 && c <= 0xdfff) || c === 0xfffe || c === 0xffff;
}

/** True for text every export format can carry: no control characters other than a line break or a tab in notes, and no broken characters. */
function cleanText(s: string, multiline: boolean): boolean {
  for (const ch of s) if (badCodePoint(ch.codePointAt(0) ?? 0, multiline)) return false;
  return true;
}

function checkText(c: Checker, v: unknown, path: string, max: number, multiline: boolean): void {
  if (!c.str(v, path)) return;
  if (v.length > max) c.fail(path, `longer than ${max} characters`);
  if (!cleanText(v, multiline)) c.fail(path, 'holds a control character or a broken character');
}

function checkPosition(c: Checker, v: unknown, path: string): void {
  if (!c.obj(v, path, ['lng', 'lat', 'accuracyM', 'elevationM', 'source', 'time'])) return;
  c.num(v['lng'], `${path}.lng`, (n) => n >= -180 && n <= 180, 'from -180 to 180');
  c.num(v['lat'], `${path}.lat`, (n) => n >= -90 && n <= 90, 'from -90 to 90');
  if (v['accuracyM'] !== null) c.num(v['accuracyM'], `${path}.accuracyM`, (n) => n >= 0, 'that is 0 or more, or null');
  if (v['elevationM'] !== null) c.num(v['elevationM'], `${path}.elevationM`, (n) => n > -1000 && n < 10000, 'between -1000 and 10000, or null');
  c.oneOf(v['source'], `${path}.source`, POSITION_SOURCES);
  if (v['time'] !== null) c.time(v['time'], `${path}.time`);
}

function checkPhoto(c: Checker, v: unknown, path: string): void {
  if (v === null) return;
  if (!c.obj(v, path, ['id', 'width', 'height'])) return;
  if (c.str(v['id'], `${path}.id`) && !ID_NAME.test(v['id'])) c.fail(`${path}.id`, 'not a photo id');
  const size = (n: number) => Number.isInteger(n) && n > 0 && n <= 20000;
  c.num(v['width'], `${path}.width`, size, 'that is a whole number of pixels');
  c.num(v['height'], `${path}.height`, size, 'that is a whole number of pixels');
}

/** Every reason a value is not a waypoint of this version; empty when it is one. */
export function validateWaypoint(v: unknown): string[] {
  const c = new Checker();
  const keys = ['format', 'version', 'id', 'name', 'type', 'customType', 'notes', 'color', 'at', 'photo', 'goodWinds', 'createdAt', 'updatedAt'];
  if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    if (o['format'] !== WAYPOINT_FORMAT) return [`waypoint.format: not ${WAYPOINT_FORMAT}`];
    if (o['version'] !== WAYPOINT_VERSION) return [`waypoint.version: ${String(o['version'])} is not version ${WAYPOINT_VERSION}`];
  }
  if (!c.obj(v, 'waypoint', keys)) return c.errors;
  if (c.str(v['id'], 'waypoint.id') && !ID_NAME.test(v['id'])) c.fail('waypoint.id', 'not a document id');
  checkText(c, v['name'], 'waypoint.name', MAX_NAME, false);
  const typeOk = c.oneOf(v['type'], 'waypoint.type', WAYPOINT_TYPES);
  checkText(c, v['customType'], 'waypoint.customType', MAX_CUSTOM_TYPE, false);
  if (typeOk && v['type'] !== 'custom' && v['customType'] !== '') c.fail('waypoint.customType', 'only a custom waypoint has its own type word');
  checkText(c, v['notes'], 'waypoint.notes', MAX_NOTES, true);
  c.oneOf(v['color'], 'waypoint.color', WAYPOINT_COLORS);
  checkPosition(c, v['at'], 'waypoint.at');
  checkPhoto(c, v['photo'], 'waypoint.photo');
  const winds = v['goodWinds'];
  if (c.arr(winds, 'waypoint.goodWinds')) {
    const inOrder = winds.every((s, i) => typeof s === 'number' && Number.isInteger(s) && s >= 0 && s < 16 && (i === 0 || s > (winds[i - 1] as number)));
    if (!inOrder) c.fail('waypoint.goodWinds', 'not compass sectors from 0 to 15, each once, in order');
  }
  c.time(v['createdAt'], 'waypoint.createdAt');
  c.time(v['updatedAt'], 'waypoint.updatedAt');
  return c.errors;
}

/**
 * Text as a field will hold it: control characters out (line breaks and tabs
 * stay in notes), line ends made "\n", the ends trimmed, and cut to the
 * field's length without splitting a pair of code units.
 */
export function tidyText(s: string, max: number, multiline: boolean): string {
  let out = '';
  for (const ch of s.replace(/\r\n?/g, '\n')) {
    out += badCodePoint(ch.codePointAt(0) ?? 0, multiline) ? ' ' : ch;
  }
  out = multiline ? out.replace(/[ \t]+\n/g, '\n').trim() : out.replace(/\s+/g, ' ').trim();
  if (out.length <= max) return out;
  let cut = out.slice(0, max);
  const last = cut.charCodeAt(cut.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) cut = cut.slice(0, -1);
  return cut.trimEnd();
}
