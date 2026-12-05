// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The user's tracks (D46): each track's record is a document in the
// collection "tracks" (track.ts), and its points are a log kept by the
// recorder (platform/tracks.ts). This is the one place that keeps the two
// together:
//
// - A new recording saves the record first and starts the recorder second,
//   so a recording never runs without a record.
// - A log with no record (the record could not be saved, or was lost) is
//   never thrown away: load() gives it a record, so a path the user walked
//   always shows in the list.
// - Removing a track removes the log first and the record second, so a
//   failure half way leaves a record the user can remove again, not a log
//   nobody can see.
//
// Beside the records, one small document of view settings: which tracks the
// user has hidden from the map. And one more for the Layers switch that
// shows or hides every track at once (added 2026-12-05 with the screens, as
// its own document so the view document keeps its fields).

import type { DocumentStore } from '../platform/documents';
import type { TrackRecorder } from '../platform/tracks';
import { emptyTrackLog, feedTrackLog, type TrackLogState } from './track-log';
import { newTrack, parseTrack, serializeTrack, type Track } from './track';

export const TRACK_COLLECTION = 'tracks';
export const TRACK_VIEW_COLLECTION = 'track-view';
const VIEW_ID = 'view';
const LAYER_ID = 'layer';

export type TrackEntry = { id: string; ok: true; track: Track } | { id: string; ok: false; errors: string[] };

export interface TrackView {
  /** Ids of tracks the user hid from the map. */
  hidden: string[];
}

/** Newest first; unreadable documents last, by id. */
export function sortTracks(entries: TrackEntry[]): TrackEntry[] {
  return [...entries].sort((a, b) => {
    if (a.ok !== b.ok) return a.ok ? -1 : 1;
    if (a.ok && b.ok) return b.track.createdAt.localeCompare(a.track.createdAt) || a.id.localeCompare(b.id);
    return a.id.localeCompare(b.id);
  });
}

export function readTrackEntry(id: string, text: string): TrackEntry {
  const got = parseTrack(text);
  if (!got.ok) return { id, ok: false, errors: got.errors };
  if (got.track.id !== id) return { id, ok: false, errors: [`track.id: ${got.track.id} is not the document's id ${id}`] };
  return { id, ok: true, track: got.track };
}

/** Reads a whole log through the recorder. */
export async function readWholeLog(recorder: TrackRecorder, id: string): Promise<TrackLogState> {
  const state = emptyTrackLog();
  let from = 0;
  // A log grows while it is read only for the track being recorded; the loop ends at the first "end".
  for (;;) {
    const chunk = await recorder.read(id, from);
    feedTrackLog(state, chunk.text);
    if (chunk.end || chunk.next <= from) break;
    from = chunk.next;
  }
  return state;
}

/** A log being followed as it grows: call poll() whenever the recorder says points were added. */
export class LiveLog {
  readonly state: TrackLogState = emptyTrackLog();
  private next = 0;
  private busy: Promise<number> | null = null;

  constructor(
    private readonly recorder: TrackRecorder,
    readonly id: string,
  ) {}

  /** Reads what was added since the last poll. Gives how many points came. Calls made while one runs share its result. */
  poll(): Promise<number> {
    this.busy ??= this.readOn().finally(() => {
      this.busy = null;
    });
    return this.busy;
  }

  private async readOn(): Promise<number> {
    let added = 0;
    for (;;) {
      const chunk = await this.recorder.read(this.id, this.next);
      added += feedTrackLog(this.state, chunk.text);
      const moved = chunk.next > this.next;
      this.next = Math.max(this.next, chunk.next);
      if (chunk.end || !moved) break;
    }
    return added;
  }
}

export class TrackLibrary {
  constructor(
    private readonly store: DocumentStore,
    private readonly recorder: TrackRecorder,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** True when tracks outlast the app closing: both the records and the logs are kept. */
  get keeps(): boolean {
    return this.store.keeps && this.recorder.keeps;
  }

  /**
   * Every track, newest first. A log with no record is given one, named
   * for nothing (the screens show its day), so it can be seen, renamed or
   * removed.
   */
  async load(): Promise<TrackEntry[]> {
    const docs = await this.store.list(TRACK_COLLECTION);
    const entries = docs.map((d) => readTrackEntry(d.id, d.text));
    const known = new Set(entries.map((e) => e.id));
    let logs: string[] = [];
    try {
      logs = await this.recorder.list();
    } catch {
      // The records still show; a log with no record is found on a later load.
    }
    for (const id of logs) {
      if (known.has(id)) continue;
      const track = newTrack(id, 'recorded', this.now());
      try {
        await this.store.put(TRACK_COLLECTION, id, serializeTrack(track));
      } catch {
        // Listed for this session all the same.
      }
      entries.push({ id, ok: true, track });
    }
    return sortTracks(entries);
  }

  async save(t: Track): Promise<void> {
    await this.store.put(TRACK_COLLECTION, t.id, serializeTrack(t));
  }

  /** Removes a track: its log, then its record. Refused by the recorder for the track being recorded. */
  async remove(id: string): Promise<void> {
    await this.recorder.delete(id);
    await this.store.delete(TRACK_COLLECTION, id);
  }

  async loadView(): Promise<TrackView> {
    const text = await this.store.get(TRACK_VIEW_COLLECTION, VIEW_ID);
    if (!text) return { hidden: [] };
    try {
      const v = JSON.parse(text) as Partial<TrackView>;
      return { hidden: Array.isArray(v.hidden) ? v.hidden.filter((x): x is string => typeof x === 'string') : [] };
    } catch {
      return { hidden: [] };
    }
  }

  async saveView(v: TrackView): Promise<void> {
    await this.store.put(TRACK_VIEW_COLLECTION, VIEW_ID, JSON.stringify(v));
  }

  /** The Layers switch: tracks drawn on the map or not. On until the user turns it off. */
  async loadShown(): Promise<boolean> {
    const text = await this.store.get(TRACK_VIEW_COLLECTION, LAYER_ID);
    if (!text) return true;
    try {
      const v = JSON.parse(text) as { shown?: unknown };
      return v.shown !== false;
    } catch {
      return true;
    }
  }

  async saveShown(shown: boolean): Promise<void> {
    await this.store.put(TRACK_VIEW_COLLECTION, LAYER_ID, JSON.stringify({ shown }));
  }
}
