// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The words for a waypoint's type and the name it is shown by. Kept apart
// from the screens because the export files use the same words, and the
// import reads them back.

import { WAYPOINT_TYPES, type Waypoint, type WaypointType } from './waypoint';

/** The name of each type, as the user reads it. */
export const TYPE_LABEL: Record<WaypointType, string> = {
  corner: 'Corner or marker',
  'trail-camera': 'Trail camera',
  'tree-stand': 'Tree stand',
  parking: 'Parking',
  sighting: 'Animal sighting',
  custom: 'Other',
};

/** The words for what a waypoint is: the type's name, or the user's own word for a custom one ("" when none was given). */
export function typeText(w: Pick<Waypoint, 'type' | 'customType'>): string {
  return w.type === 'custom' ? w.customType : TYPE_LABEL[w.type];
}

/** The name a waypoint is shown by: its own, or failing that what it is. */
export function displayName(w: Pick<Waypoint, 'name' | 'type' | 'customType'>): string {
  return w.name || typeText(w) || 'Waypoint';
}

/** The type whose name a text is, whatever its capitals and spacing; null when it is none of them. A custom waypoint's "Other" is not matched. */
export function typeFromText(text: string): Exclude<WaypointType, 'custom'> | null {
  const key = text.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!key) return null;
  for (const t of WAYPOINT_TYPES) {
    if (t !== 'custom' && TYPE_LABEL[t].toLowerCase() === key) return t;
  }
  return null;
}
