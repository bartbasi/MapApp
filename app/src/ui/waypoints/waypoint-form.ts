// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The waypoint edit form as plain data, and the rules between its fields:
// - Picking a type gives the pin that type's color, unless the user has
//   picked a color by hand. An existing waypoint whose color differs from its
//   type's counts as picked by hand.
// - The user's own word for "Other" is kept while another type is tried, and
//   saved only with "Other".
// - Text is tidied as the waypoint will hold it (tidyText) and measured
//   against the field's limit. A form over a limit is not saved: the screen
//   says how much to take out, and nothing is cut without the user seeing it.

import { DEFAULT_COLOR, MAX_CUSTOM_TYPE, MAX_NAME, MAX_NOTES, tidyText, type Waypoint, type WaypointColor, type WaypointType } from '../../waypoints/waypoint';
import { limitText } from './waypoint-words';

export interface WaypointForm {
  name: string;
  type: WaypointType;
  customType: string;
  notes: string;
  color: WaypointColor;
  colorByHand: boolean;
}

export type FormField = 'name' | 'customType' | 'notes';

export const FIELD_LIMITS: Record<FormField, { max: number; multiline: boolean }> = {
  name: { max: MAX_NAME, multiline: false },
  customType: { max: MAX_CUSTOM_TYPE, multiline: false },
  notes: { max: MAX_NOTES, multiline: true },
};

export function formFrom(w: Waypoint): WaypointForm {
  return { name: w.name, type: w.type, customType: w.customType, notes: w.notes, color: w.color, colorByHand: w.color !== DEFAULT_COLOR[w.type] };
}

export function pickType(f: WaypointForm, type: WaypointType): WaypointForm {
  return { ...f, type, color: f.colorByHand ? f.color : DEFAULT_COLOR[type] };
}

export function pickColor(f: WaypointForm, color: WaypointColor): WaypointForm {
  return { ...f, color, colorByHand: true };
}

/** A field's text as it would be saved, before any cut. */
export function tidied(field: FormField, text: string): string {
  const l = FIELD_LIMITS[field];
  return tidyText(text, Number.MAX_SAFE_INTEGER, l.multiline);
}

/** What to say under a field near or over its limit, or null. */
export function fieldNote(field: FormField, text: string): { text: string; over: boolean } | null {
  return limitText(tidied(field, text).length, FIELD_LIMITS[field].max);
}

/** True when every field is within its limit. The word for "Other" counts only with "Other" picked. */
export function formFits(f: WaypointForm): boolean {
  if (fieldNote('name', f.name)?.over) return false;
  if (fieldNote('notes', f.notes)?.over) return false;
  return !(f.type === 'custom' && fieldNote('customType', f.customType)?.over);
}

/**
 * The draft a save starts from. The form does not hold the good wind
 * directions: they are marked in the waypoint's panel and may have been
 * saved since the form opened, so the stored waypoint's are taken.
 */
export function draftForSave(draft: Waypoint, stored: Waypoint | null): Waypoint {
  return stored ? { ...draft, goodWinds: stored.goodWinds } : draft;
}

/** The waypoint as the form says, ready to save. Call only when formFits(). */
export function applyForm(w: Waypoint, f: WaypointForm, now: Date): Waypoint {
  return {
    ...w,
    name: tidyText(f.name, MAX_NAME, false),
    type: f.type,
    customType: f.type === 'custom' ? tidyText(f.customType, MAX_CUSTOM_TYPE, false) : '',
    notes: tidyText(f.notes, MAX_NOTES, true),
    color: f.color,
    updatedAt: now.toISOString(),
  };
}
