// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What reading a file would do with the tracks in it, before anything is
// stored. The screen shows the counts and the user confirms.
//
// THE RULE FOR A TRACK IN A FILE
//
// - A track that carries the id of a track this phone already has is
//   already here. It is never overwritten: a recorded path is not changed by
//   a file.
// - Any other track is new, and is stored under a new id, so a file can never
//   choose the name of a file on the phone.
// - Except: a track counts as already here when the phone has a track with
//   the same name, the same number of points and the same first point. This
//   is how a track from another program is known again, so reading one file
//   twice does not double every track. It is applied to a track from this app
//   whose id the phone does not have too, for the same reason: the first read
//   stored it under a new id, so the second read would not find the file's
//   id. (The brief states the rule for other programs' tracks; see the
//   report of 2026-12-05.)
// - The same track twice in one file is taken once.
//
// Nothing is ever deleted by an import.

import type { InterchangeTrack } from '../interchange/items';

/** What the phone knows of a track it has, for telling whether a file's track is the same. */
export interface TrackSummary {
  id: string;
  name: string;
  points: number;
  /** The first point, [lng, lat]; null for a track with no points, or whose points could not be read. */
  first: [number, number] | null;
}

export interface TrackImportPlan {
  /** New to the phone, each with the id it will be stored under. */
  add: { id: string; track: InterchangeTrack }[];
  /** Already on the phone, by id or by name, points and first point. */
  same: number;
  /** In the file but with no points, so nothing to store. */
  empty: number;
}

/** The log keeps 7 decimals of a degree (track-log.ts), so points are compared at that. */
const at7 = (v: number) => Math.round(v * 1e7);

export function pointCount(t: Pick<InterchangeTrack, 'segments'>): number {
  return t.segments.reduce((n, s) => n + s.length, 0);
}

function firstPoint(t: Pick<InterchangeTrack, 'segments'>): [number, number] | null {
  for (const s of t.segments) if (s[0]) return [s[0].lng, s[0].lat];
  return null;
}

function contentKey(name: string, points: number, first: [number, number] | null): string | null {
  return first ? `${name}\n${points}\n${at7(first[0])},${at7(first[1])}` : null;
}

export function planTrackImport(existing: readonly TrackSummary[], read: readonly InterchangeTrack[], newId: () => string): TrackImportPlan {
  const plan: TrackImportPlan = { add: [], same: 0, empty: 0 };
  const ids = new Set(existing.map((t) => t.id));
  const contents = new Set(existing.map((t) => contentKey(t.name, t.points, t.first)).filter((k): k is string => k !== null));
  const seenIds = new Set<string>();
  for (const t of read) {
    if (t.id !== null) {
      if (seenIds.has(t.id)) continue;
      seenIds.add(t.id);
      if (ids.has(t.id)) {
        plan.same++;
        continue;
      }
    }
    const n = pointCount(t);
    if (n === 0) {
      plan.empty++;
      continue;
    }
    const key = contentKey(t.name, n, firstPoint(t));
    if (key && contents.has(key)) {
      plan.same++;
      continue;
    }
    if (key) contents.add(key);
    plan.add.push({ id: newId(), track: t });
  }
  return plan;
}
