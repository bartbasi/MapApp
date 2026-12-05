// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A track's own record (D46): its name, notes and color, where it came
// from, and its figures once it is finished. One small JSON document in the
// collection "tracks", like a waypoint. The points are not in it: they are
// the track's point log, kept by the recorder (platform/tracks.ts).
//
// Whether a track is being recorded is not in the document either. The
// recorder says which track is active; a document cannot go stale about it.
//
// parseTrack is strict, like the waypoint reader.

import { Checker } from '../util/checker';
import { MAX_NAME, MAX_NOTES, WAYPOINT_COLORS, type WaypointColor } from '../waypoints/waypoint';
import type { TrackStats } from './track-stats';

export const TRACK_FORMAT = 'mapapp-track';
export const TRACK_VERSION = 1;

export const TRACK_ORIGINS = ['recorded', 'import'] as const;
export type TrackOrigin = (typeof TRACK_ORIGINS)[number];

export interface Track {
  format: typeof TRACK_FORMAT;
  version: typeof TRACK_VERSION;
  id: string;
  /** May be empty; the screens then show the day it was made. */
  name: string;
  notes: string;
  color: WaypointColor;
  origin: TrackOrigin;
  /** The figures as last worked out from the log; null until a recording is stopped. The log is the truth. */
  stats: TrackStats | null;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_TRACK_COLOR: WaypointColor = 'blue';

export function newTrack(id: string, origin: TrackOrigin, now: Date): Track {
  const t = now.toISOString();
  return { format: TRACK_FORMAT, version: TRACK_VERSION, id, name: '', notes: '', color: DEFAULT_TRACK_COLOR, origin, stats: null, createdAt: t, updatedAt: t };
}

export function serializeTrack(t: Track): string {
  return JSON.stringify(t);
}

export type TrackParse = { ok: true; track: Track } | { ok: false; errors: string[] };

export function parseTrack(input: unknown): TrackParse {
  let value = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch {
      return { ok: false, errors: ['not JSON'] };
    }
  }
  const errors = validateTrack(value);
  return errors.length === 0 ? { ok: true, track: value as Track } : { ok: false, errors };
}

const ID_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

function cleanText(s: string, multiline: boolean): boolean {
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    if (c === 0x7f || (c < 0x20 && !(multiline && (c === 0x0a || c === 0x09)))) return false;
    if ((c >= 0xd800 && c <= 0xdfff) || c === 0xfffe || c === 0xffff) return false;
  }
  return true;
}

function checkText(c: Checker, v: unknown, path: string, max: number, multiline: boolean): void {
  if (!c.str(v, path)) return;
  if (v.length > max) c.fail(path, `longer than ${max} characters`);
  if (!cleanText(v, multiline)) c.fail(path, 'holds a control character or a broken character');
}

function checkStats(c: Checker, v: unknown, path: string): void {
  if (v === null) return;
  if (!c.obj(v, path, ['distanceM', 'durationMs', 'points', 'startMs', 'endMs', 'bounds'])) return;
  const atLeast0 = (n: number) => n >= 0;
  const whole = (n: number) => Number.isInteger(n) && n >= 0;
  c.num(v['distanceM'], `${path}.distanceM`, atLeast0, 'that is 0 or more');
  if (v['durationMs'] !== null) c.num(v['durationMs'], `${path}.durationMs`, atLeast0, 'that is 0 or more, or null');
  c.num(v['points'], `${path}.points`, whole, 'that is a whole number');
  if (v['startMs'] !== null) c.num(v['startMs'], `${path}.startMs`, atLeast0, 'that is 0 or more, or null');
  if (v['endMs'] !== null) c.num(v['endMs'], `${path}.endMs`, atLeast0, 'that is 0 or more, or null');
  const b = v['bounds'];
  if (b === null) return;
  if (!c.arr(b, `${path}.bounds`)) return;
  if (b.length !== 4 || !b.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    c.fail(`${path}.bounds`, 'not four numbers');
    return;
  }
  const [w, s, e, n] = b as [number, number, number, number];
  if (w < -180 || e > 180 || s < -90 || n > 90 || w > e || s > n) c.fail(`${path}.bounds`, 'not west, south, east, north on the earth');
}

/** Every reason a value is not a track record of this version; empty when it is one. */
export function validateTrack(v: unknown): string[] {
  const c = new Checker();
  if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    if (o['format'] !== TRACK_FORMAT) return [`track.format: not ${TRACK_FORMAT}`];
    if (o['version'] !== TRACK_VERSION) return [`track.version: ${String(o['version'])} is not version ${TRACK_VERSION}`];
  }
  if (!c.obj(v, 'track', ['format', 'version', 'id', 'name', 'notes', 'color', 'origin', 'stats', 'createdAt', 'updatedAt'])) return c.errors;
  if (c.str(v['id'], 'track.id') && !ID_NAME.test(v['id'])) c.fail('track.id', 'not a document id');
  checkText(c, v['name'], 'track.name', MAX_NAME, false);
  checkText(c, v['notes'], 'track.notes', MAX_NOTES, true);
  c.oneOf(v['color'], 'track.color', WAYPOINT_COLORS);
  c.oneOf(v['origin'], 'track.origin', TRACK_ORIGINS);
  checkStats(c, v['stats'], 'track.stats');
  c.time(v['createdAt'], 'track.createdAt');
  c.time(v['updatedAt'], 'track.updatedAt');
  return c.errors;
}
