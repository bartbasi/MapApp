// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Which stored photos may be deleted, and when, while a waypoint is edited
// (D45). The rule:
// - A photo is stored as soon as it is taken, and is "pending" until the
//   waypoint that points at it is saved. No saved waypoint points at a
//   pending photo, so it can be deleted at any time: when it is replaced or
//   removed in the form, or when the edit is thrown away.
// - The photo the saved waypoint pointed at when the edit began is deleted
//   only after the waypoint is saved without it. A failed save, or an edit
//   thrown away, never loses it.
// - At start, a stored photo no waypoint points at is deleted, but only when
//   every stored waypoint could be read: an unreadable one may still own a
//   photo.

import type { WaypointEntry } from '../../waypoints/waypoint-library';

export class DraftPhotos {
  private readonly pending = new Set<string>();
  private saved: string | null = null;

  /** `drop` deletes a photo from the store. */
  constructor(private readonly drop: (id: string) => void) {}

  /** An edit begins of a waypoint whose saved photo is `savedId` (null for a new waypoint). Any earlier draft must have been ended. */
  begin(savedId: string | null): void {
    this.pending.clear();
    this.saved = savedId;
  }

  /** A photo was stored for the form, in place of `before` (the form's photo until now, or null). */
  added(id: string, before: string | null): void {
    this.pending.add(id);
    if (before) this.removed(before);
  }

  /** The form no longer points at a photo. A pending one goes now; the saved one waits for the save. */
  removed(id: string): void {
    if (this.pending.delete(id)) this.drop(id);
  }

  /** The waypoint was saved pointing at `kept` (or at no photo): every other photo of this edit goes. */
  savedWith(kept: string | null): void {
    for (const id of this.pending) if (id !== kept) this.drop(id);
    if (this.saved && this.saved !== kept) this.drop(this.saved);
    this.pending.clear();
    this.saved = kept;
  }

  /** The edit was thrown away: the photos taken for it go, the saved one stays. */
  thrownAway(): void {
    for (const id of this.pending) this.drop(id);
    this.pending.clear();
    this.saved = null;
  }

  isPending(id: string): boolean {
    return this.pending.has(id);
  }
}

/** The stored photos no waypoint points at; none when any waypoint could not be read. */
export function unusedPhotos(entries: readonly WaypointEntry[], stored: readonly string[], pending: (id: string) => boolean): string[] {
  if (!entries.every((e) => e.ok)) return [];
  const used = new Set(entries.flatMap((e) => (e.ok && e.waypoint.photo ? [e.waypoint.photo.id] : [])));
  return stored.filter((id) => !used.has(id) && !pending(id));
}
