// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every sentence the waypoint screens say that depends on the data, in one
// place, so they can be tested. Plain words, one idea per sentence, feet
// first with meters in brackets (ui/format.ts), directions as compass words
// as the parcel panel names a lot's sides.

import { groundDistanceM } from '../../geo/ground';
import { bearingDeg, compassWord } from '../../parcels/side-list';
import type { WaypointImportPlan } from '../../interchange/import-plan';
import type { WaypointPosition } from '../../waypoints/waypoint';
import { formatDate, formatDistance, formatSize } from '../format';

/** The phone's position, as the screens are given it. */
export interface PhoneAt {
  lng: number;
  lat: number;
  accuracyM: number;
}

export const NOT_KEPT_TEXT = 'Waypoints are not kept on this phone yet. You can add and use them now, but they are gone when the app closes.';
export const PHOTOS_NOT_KEPT_TEXT = 'Photos are kept for this session only. They are gone when the app closes.';
export const EMPTY_TEXT = 'A waypoint marks a spot you want to find again, such as a property corner, a surveyor’s marker or where you parked. You can give it a name, a note and a photo.';
export const LONG_PRESS_HINT = 'You can also press and hold a spot on the map to add a waypoint there.';
export const EXPORT_NOTE = 'The file holds each waypoint’s position, name, type, color and notes. Photos stay on this phone.';
export const EXPORT_TRACKS_NOTE = 'Each track keeps its path, its name and its notes. A track being recorded is left out until it is stopped.';
export const NO_FIX_TEXT = 'There is no usable GPS position yet.';
export const MAX_IMPORT_BYTES = 20 * 1000 * 1000;

/** "40.123456, -88.123456": latitude first, six decimals (about 10 cm). */
export function coordinatesText(at: { lng: number; lat: number }): string {
  return `${at.lat.toFixed(6)}, ${at.lng.toFixed(6)}`;
}

/** Where the position came from, as a sentence. */
export function sourceText(at: Pick<WaypointPosition, 'source'>): string {
  switch (at.source) {
    case 'gps':
      return 'Taken from the phone’s GPS.';
    case 'map':
      return 'Marked on the map.';
    case 'import':
      return 'Read from a file.';
  }
}

/** "Accurate to about 10 ft (3 m).", or null when not known. */
export function accuracyLine(accuracyM: number | null): string | null {
  if (accuracyM === null || !Number.isFinite(accuracyM) || accuracyM <= 0) return null;
  return `Accurate to about ${formatDistance(accuracyM, { rounding: 'about' }).text}.`;
}

/** The distance and direction from the phone to a spot; null when the spot is within the GPS error of the phone. */
function away(phone: PhoneAt, at: Pick<WaypointPosition, 'lng' | 'lat' | 'accuracyM'>): { m: number; way: string } | null {
  const m = groundDistanceM([phone.lng, phone.lat], [at.lng, at.lat]);
  const near = Math.max(3, phone.accuracyM, at.accuracyM ?? 0);
  if (m <= near) return null;
  return { m, way: compassWord(bearingDeg([phone.lng, phone.lat], [at.lng, at.lat])) };
}

/** For a waypoint's panel: "330 ft (101 m) to the northeast of you." */
export function fromPhoneText(phone: PhoneAt, at: Pick<WaypointPosition, 'lng' | 'lat' | 'accuracyM'>): string {
  const a = away(phone, at);
  if (!a) return 'You are at it, as near as the GPS can tell.';
  return `${formatDistance(a.m).text} to the ${a.way} of you.`;
}

/** For a row of the list: "330 ft to the northeast", or "Here". */
export function rowDistanceText(phone: PhoneAt, at: Pick<WaypointPosition, 'lng' | 'lat' | 'accuracyM'>): string {
  const a = away(phone, at);
  if (!a) return 'Here';
  return `${formatDistance(a.m).imperial} to the ${a.way}`;
}

/** A stored time as the day it was, on this phone's clock: "December 5, 2026". */
export function dayText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'an unknown day';
  const pad = (n: number) => String(n).padStart(2, '0');
  return formatDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
}

/** When it was added, and changed if on a later day. */
export function datesText(createdAt: string, updatedAt: string): string {
  const added = dayText(createdAt);
  const changed = dayText(updatedAt);
  return changed === added ? `Added ${added}.` : `Added ${added}. Last changed ${changed}.`;
}

/**
 * What to say near a text field's limit: nothing well under it, a count
 * close to it, and how much to take out over it. Over the limit the form is
 * not saved, so nothing is cut without the user seeing it.
 */
export function limitText(length: number, max: number): { text: string; over: boolean } | null {
  if (length > max) {
    const n = length - max;
    return { text: `${n} character${n === 1 ? '' : 's'} too long. Shorten it to save.`, over: true };
  }
  if (length >= Math.floor(max * 0.8)) return { text: `${length} of ${max} characters.`, over: false };
  return null;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What a file would do, line by line, before anything is stored. */
export interface ImportFacts {
  plan: WaypointImportPlan;
  /** Items left out, such as a point with no position. */
  skipped: number;
  /** Names, notes or type words cut to the length a field holds. */
  cut: number;
  /** How many tracks the file holds. */
  tracks: number;
  /** What would be done with them; absent where this phone keeps no tracks. */
  trackPlan?: TrackCounts | null;
}

/** What reading a file would do with its tracks (tracks/track-import.ts), as counts. */
export interface TrackCounts {
  add: number;
  same: number;
  empty: number;
}

export function importLines(f: ImportFacts): string[] {
  const p = f.plan;
  const out: string[] = [];
  const total = p.add.length + p.update.length + p.same + p.newerHere;
  const t = f.trackPlan ?? null;
  const tracksRead = t ? t.add + t.same : 0;
  if (total === 0 && tracksRead === 0) out.push(t ? 'The file holds no waypoints or tracks this app can read.' : 'The file holds no waypoints this app can read.');
  if (p.add.length) out.push(`${count(p.add.length, 'waypoint is', 'waypoints are')} new to this phone and would be added.`);
  if (p.update.length) out.push(`${count(p.update.length, 'waypoint was', 'waypoints were')} changed later in the file and would be updated here. ${p.update.length === 1 ? 'Its photo stays.' : 'Their photos stay.'}`);
  if (p.same) out.push(`${count(p.same, 'waypoint is', 'waypoints are')} already on this phone and would be left as ${p.same === 1 ? 'it is' : 'they are'}.`);
  if (p.newerHere) out.push(`${count(p.newerHere, 'waypoint is', 'waypoints are')} newer on this phone than in the file and would be left as ${p.newerHere === 1 ? 'it is' : 'they are'}.`);
  if (f.skipped) out.push(`${count(f.skipped, 'item', 'items')} in the file could not be read and would be left out.`);
  if (f.cut) out.push(`${count(f.cut, 'name or note was', 'names or notes were')} too long and would be cut to the length a waypoint holds.`);
  if (t) {
    if (t.add) out.push(`${count(t.add, 'track is', 'tracks are')} new to this phone and would be added.`);
    if (t.same) out.push(`${count(t.same, 'track is', 'tracks are')} already on this phone and would be left as ${t.same === 1 ? 'it is' : 'they are'}.`);
    if (t.empty) out.push(`${count(t.empty, 'track', 'tracks')} in the file ${t.empty === 1 ? 'has' : 'have'} no points and would be left out.`);
  } else if (f.tracks) out.push(`The file also holds ${count(f.tracks, 'track', 'tracks')}. This phone does not keep tracks.`);
  return out;
}

/** The button that stores what a file would add and update. */
export function importButtonText(plan: WaypointImportPlan, tracksToAdd = 0): string {
  const a = plan.add.length;
  const u = plan.update.length;
  if (tracksToAdd) {
    const adds = [a ? count(a, 'waypoint', 'waypoints') : '', count(tracksToAdd, 'track', 'tracks')].filter(Boolean).join(' and ');
    return u ? `Add ${adds}, update ${u}` : `Add ${adds}`;
  }
  if (a && u) return `Add ${a} and update ${u}`;
  if (a) return `Add ${count(a, 'waypoint', 'waypoints')}`;
  return `Update ${count(u, 'waypoint', 'waypoints')}`;
}

/** What an import did. */
export function importDoneText(added: number, updated: number, failed: number, tracksAdded = 0, tracksFailed = 0): string {
  const did: string[] = [];
  if (added) did.push(`Added ${count(added, 'waypoint', 'waypoints')}.`);
  if (updated) did.push(`Updated ${count(updated, 'waypoint', 'waypoints')}.`);
  if (tracksAdded) did.push(`Added ${count(tracksAdded, 'track', 'tracks')}.`);
  if (failed) did.push(`${count(failed, 'waypoint', 'waypoints')} could not be saved. Read the file again to try once more.`);
  if (tracksFailed) did.push(`${count(tracksFailed, 'track', 'tracks')} could not be saved. Read the file again to try once more.`);
  return did.join(' ') || 'Nothing was changed.';
}

/** A file too large to read. */
export function tooLargeText(bytes: number): string {
  return `This file is ${formatSize(bytes)}. The app reads files of up to ${formatSize(MAX_IMPORT_BYTES)}, so it was not read.`;
}

/** After an export. */
export function exportDoneText(n: number, fileName: string): string {
  return `Saved ${count(n, 'waypoint', 'waypoints')} to ${fileName}. Photos stay on this phone.`;
}

/** After the user backed out of the system's save screen. */
export const EXPORT_CANCELLED_TEXT = 'The save screen was closed, so no file was saved.';

/**
 * A line about the last file saved, kept with the state of the list it was
 * said about. It shows only while the list is still that list: once a
 * waypoint is added, changed or deleted, it no longer describes the file.
 */
export interface FileNote {
  text: string;
  /** True when a file was written; false when nothing was saved. */
  saved: boolean;
  /** listKey() of the list when the note was made. */
  listKey: string;
}

/** A key that changes whenever an item is added, changed or deleted. */
export function listKey(items: readonly { id: string; updatedAt?: string }[]): string {
  return items.map((i) => `${i.id}@${i.updatedAt ?? ''}`).join('|');
}

/** The note, while it still describes the list; else null. */
export function currentFileNote(note: FileNote | null, key: string): FileNote | null {
  return note && note.listKey === key ? note : null;
}

/** "Delete Corner 4 from this phone?" */
export function deleteQuestion(name: string): string {
  return `Delete ${name} from this phone?`;
}
