// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What an export file holds and what reading one gives, the same for GPX and
// GeoJSON (the brief: "Waypoints and tracks move in and out as GPX and
// GeoJSON files"). A file written by this app carries the app's own record
// of each item beside the standard fields, so an export read back gives the
// same waypoints and tracks. A file from anywhere else is read from its
// standard fields.
//
// Photos do not travel in either format. A waypoint read from a file has no
// photo; the import keeps the photo of a waypoint already on the phone.

import { DEFAULT_COLOR, MAX_CUSTOM_TYPE, MAX_NAME, MAX_NOTES, newWaypoint, tidyText, WAYPOINT_COLORS, type Waypoint, type WaypointColor, type WaypointPosition } from '../waypoints/waypoint';
import { typeFromText } from '../waypoints/waypoint-text';

export interface TrackPoint {
  lng: number;
  lat: number;
  /** Meters above sea level; null when not known. */
  elevationM: number | null;
  /** ISO 8601; null when not known. */
  time: string | null;
}

/** A recorded path: one or more unbroken runs of points. A pause in recording starts a new run. */
export interface InterchangeTrack {
  /** The track's id in this app; null for a track from another program. */
  id: string | null;
  name: string;
  notes: string;
  segments: TrackPoint[][];
  /** This app's own record of the track, when the file carries a readable one: what the standard fields have no place for. */
  own?: TrackOwnRecord;
}

/** What this app keeps of a track beside its points, so an export read back is the same track. */
export interface TrackOwnRecord {
  /** The name as the user gave it; empty when the track was never named (the file's name is then the day it was made). */
  name: string;
  color: WaypointColor;
  /** When each segment's run started and ended, [start, end] in milliseconds since 1970, one pair a segment; empty for a track with no times. */
  runs: Array<[number, number]>;
  /** Where the track first came from: recorded by this app, or read from another program's file. */
  origin: 'recorded' | 'import';
  /** When the track was made on the phone it came from, ISO 8601. */
  createdAt: string;
}

/** A track's own record from loose values, or undefined when they do not read: the color must be one of the app's, and the run times whole numbers in order, one pair a segment or none at all. */
export function readTrackOwn(name: unknown, color: unknown, runs: unknown, segments: number, origin: unknown, createdAt: unknown): TrackOwnRecord | undefined {
  if (origin !== 'recorded' && origin !== 'import') return undefined;
  const made = typeof createdAt === 'string' ? readTime(createdAt) : null;
  if (made === null) return undefined;
  if (typeof name !== 'string' || name !== tidyText(name, MAX_NAME, false)) return undefined;
  if (!WAYPOINT_COLORS.includes(color as WaypointColor)) return undefined;
  if (!Array.isArray(runs) || (runs.length !== 0 && runs.length !== segments)) return undefined;
  const out: Array<[number, number]> = [];
  for (const r of runs) {
    if (!Array.isArray(r) || r.length !== 2) return undefined;
    const [a, b] = r as unknown[];
    if (typeof a !== 'number' || typeof b !== 'number' || !Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || b < a) return undefined;
    out.push([a, b]);
  }
  return { name, color: color as WaypointColor, runs: out, origin, createdAt: made };
}

export interface ReadWaypoint {
  waypoint: Waypoint;
  /** The file carried this app's own record of the waypoint, so its id, type, color and times are as they were exported. */
  own: boolean;
}

export interface FileContents {
  waypoints: ReadWaypoint[];
  tracks: InterchangeTrack[];
  /** Items left out, each with the reason, for the screen's count and the developer console. */
  skipped: string[];
  /** How many names, notes or type words were cut to the length a field holds. */
  cutTexts: number;
}

export type FileRead = { ok: true; contents: FileContents } | { ok: false; error: string };

/** What a reader needs from outside: ids for items that have none, and the time of the import. */
export interface ReadContext {
  newId(): string;
  now: Date;
}

/** A time as the app keeps it, from text a file gave; null when it is not a time. */
export function readTime(text: string | null | undefined): string | null {
  if (typeof text !== 'string') return null;
  const t = text.trim();
  if (!/^\d{4}-\d{2}-\d{2}T/.test(t)) return null;
  const ms = Date.parse(t);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** A number from a file's text; null when it is not a plain finite number. */
export function readNumber(text: string | null | undefined): number | null {
  if (typeof text !== 'string') return null;
  const t = text.trim();
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

export function validLngLat(lng: number | null, lat: number | null): boolean {
  return lng !== null && lat !== null && lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
}

/** An elevation the app will keep; null when missing or not believable. */
export function readElevation(v: number | null): number | null {
  return v !== null && v > -1000 && v < 10000 ? v : null;
}

/** A number as a file should carry it: plain decimal, never with an exponent, and exact. */
export function writeNumber(v: number): string {
  const s = String(v);
  if (!/[eE]/.test(s)) return s;
  return v.toFixed(15).replace(/\.?0+$/, '');
}

/** Counts a cut when tidying shortened a text. */
export class TextTidier {
  cut = 0;

  tidy(text: string | null | undefined, max: number, multiline: boolean): string {
    if (typeof text !== 'string') return '';
    const out = tidyText(text, max, multiline);
    // A cut is when more than white space was lost.
    if (out.length === max && tidyText(text, max + 1, multiline).length > max) this.cut++;
    return out;
  }
}

/** The standard fields of a waypoint from another program's file. */
export interface ForeignWaypoint {
  lng: number;
  lat: number;
  elevationM: number | null;
  time: string | null;
  name: string | null;
  notes: string | null;
  /** What the file called the waypoint's kind, if anything. */
  typeText: string | null;
}

/** A waypoint of this app from another program's fields: a known type by its name, anything else as a custom type in the file's own word. */
export function waypointFromForeign(f: ForeignWaypoint, ctx: ReadContext, tidier: TextTidier): Waypoint {
  const at: WaypointPosition = { lng: f.lng, lat: f.lat, accuracyM: null, elevationM: f.elevationM, source: 'import', time: f.time };
  const known = f.typeText ? typeFromText(f.typeText) : null;
  const w = newWaypoint(ctx.newId(), at, known ?? 'custom', ctx.now);
  w.name = tidier.tidy(f.name, MAX_NAME, false);
  w.notes = tidier.tidy(f.notes, MAX_NOTES, true);
  if (!known) w.customType = tidier.tidy(f.typeText, MAX_CUSTOM_TYPE, false);
  w.color = DEFAULT_COLOR[w.type];
  if (f.time) w.createdAt = f.time;
  return w;
}

/** The text of a track's name or notes from a file. */
export function trackText(tidier: TextTidier, text: string | null | undefined, multiline: boolean): string {
  return tidier.tidy(text, multiline ? MAX_NOTES : MAX_NAME, multiline);
}
