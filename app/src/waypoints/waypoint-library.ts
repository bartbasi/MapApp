// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The user's waypoints, kept as documents (platform/documents.ts, D9, D45):
// one document per waypoint in the collection "waypoints", its id the
// waypoint's id, written by serializeWaypoint and read back by parseWaypoint.
// A document that does not read as a waypoint is listed as unreadable, with
// the reasons for the developer console, and can only be deleted.
//
// Beside them, one small document of settings: whether waypoints show on the
// map, and the type the user picked last, which a new waypoint starts with.

import type { DocumentStore } from '../platform/documents';
import { parseWaypoint, serializeWaypoint, WAYPOINT_TYPES, type Waypoint, type WaypointType } from './waypoint';

export const WAYPOINT_COLLECTION = 'waypoints';
export const WAYPOINT_VIEW_COLLECTION = 'waypoint-view';
const VIEW_ID = 'view';

export type WaypointEntry = { id: string; ok: true; waypoint: Waypoint } | { id: string; ok: false; errors: string[] };

export interface WaypointView {
  /** Waypoints are drawn on the map. */
  shown: boolean;
  /** The type a new waypoint starts with. */
  lastType: WaypointType;
}

export const DEFAULT_WAYPOINT_VIEW: WaypointView = { shown: true, lastType: 'corner' };

/** Newest first; unreadable documents last, by id. */
export function sortWaypoints(entries: WaypointEntry[]): WaypointEntry[] {
  return [...entries].sort((a, b) => {
    if (a.ok !== b.ok) return a.ok ? -1 : 1;
    if (a.ok && b.ok) return b.waypoint.updatedAt.localeCompare(a.waypoint.updatedAt) || a.id.localeCompare(b.id);
    return a.id.localeCompare(b.id);
  });
}

/** Reads one stored document as a waypoint. */
export function readWaypointEntry(id: string, text: string): WaypointEntry {
  const got = parseWaypoint(text);
  if (!got.ok) return { id, ok: false, errors: got.errors };
  if (got.waypoint.id !== id) return { id, ok: false, errors: [`waypoint.id: ${got.waypoint.id} is not the document's id ${id}`] };
  return { id, ok: true, waypoint: got.waypoint };
}

export class WaypointLibrary {
  constructor(private readonly store: DocumentStore) {}

  /** True when saved waypoints outlast the app closing. */
  get keeps(): boolean {
    return this.store.keeps;
  }

  async load(): Promise<WaypointEntry[]> {
    const docs = await this.store.list(WAYPOINT_COLLECTION);
    return sortWaypoints(docs.map((d) => readWaypointEntry(d.id, d.text)));
  }

  async save(w: Waypoint): Promise<void> {
    await this.store.put(WAYPOINT_COLLECTION, w.id, serializeWaypoint(w));
  }

  async remove(id: string): Promise<void> {
    await this.store.delete(WAYPOINT_COLLECTION, id);
  }

  async loadView(): Promise<WaypointView> {
    const text = await this.store.get(WAYPOINT_VIEW_COLLECTION, VIEW_ID);
    if (!text) return { ...DEFAULT_WAYPOINT_VIEW };
    try {
      const v = JSON.parse(text) as Partial<WaypointView>;
      return {
        shown: v.shown !== false,
        lastType: WAYPOINT_TYPES.includes(v.lastType as WaypointType) ? (v.lastType as WaypointType) : DEFAULT_WAYPOINT_VIEW.lastType,
      };
    } catch {
      return { ...DEFAULT_WAYPOINT_VIEW };
    }
  }

  async saveView(v: WaypointView): Promise<void> {
    await this.store.put(WAYPOINT_VIEW_COLLECTION, VIEW_ID, JSON.stringify(v));
  }
}
