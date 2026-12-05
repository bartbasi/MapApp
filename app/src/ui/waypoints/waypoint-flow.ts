// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Where the system back gesture or button goes inside the waypoint tool, one
// level at a time (back.ts hands the press here while the tool is open):
// - the keyboard closes first;
// - a question on screen (leave without saving? delete?) is dismissed, and
//   what the user typed stays;
// - marking a position on the map or by GPS goes back to where it was
//   started: the edit form for a move, the list for a new waypoint;
// - the edit form with changes not saved asks before they are thrown away;
//   with none it goes back to where it was opened from (the list, the
//   waypoint's panel), or closes the tool when it was opened by a long press
//   on the map;
// - a photo shown large goes back to the screen it was opened from;
// - what a file would do goes back to the list, and nothing is stored;
// - a waypoint's panel goes back to the list;
// - the list closes the tool.
// Nothing here ever gives the press to the system.

export type WaypointScreen = 'list' | 'view' | 'edit' | 'import' | 'photo';

/** The screens a form or a photo can be opened from; 'map' is a long press on the map. */
export type OpenedFrom = 'list' | 'view' | 'edit' | 'map';

export interface FlowFacts {
  /** The screen in the panel, or null while marking on the map. */
  screen: WaypointScreen | null;
  /** Marking a position: for a new waypoint or to move the one being edited. */
  marking: { purpose: 'new' | 'move'; from: OpenedFrom } | null;
  keyboardUp: boolean;
  asking: boolean;
  /** The edit form holds changes that are not saved. */
  dirty: boolean;
  /** Where the edit form was opened from. */
  editFrom: OpenedFrom;
  /** Where the photo was opened from. */
  photoFrom: OpenedFrom;
}

export type WaypointStep =
  | { kind: 'keyboard' }
  | { kind: 'dismiss' }
  | { kind: 'ask-discard' }
  | { kind: 'leave-marking'; to: WaypointScreen | 'close' }
  | { kind: 'screen'; screen: WaypointScreen }
  /** Leave the edit form, throwing away a new waypoint that was never saved. */
  | { kind: 'leave-edit'; to: WaypointScreen | 'close' }
  | { kind: 'close' };

const target = (from: OpenedFrom): WaypointScreen | 'close' => (from === 'map' ? 'close' : from);

export function waypointBackStep(f: FlowFacts): WaypointStep {
  if (f.keyboardUp) return { kind: 'keyboard' };
  if (f.asking) return { kind: 'dismiss' };
  if (f.marking) return { kind: 'leave-marking', to: f.marking.purpose === 'move' ? 'edit' : target(f.marking.from) };
  switch (f.screen) {
    case 'edit':
      return f.dirty ? { kind: 'ask-discard' } : { kind: 'leave-edit', to: target(f.editFrom) };
    case 'photo':
      return { kind: 'screen', screen: f.photoFrom === 'edit' ? 'edit' : 'view' };
    case 'import':
    case 'view':
      return { kind: 'screen', screen: 'list' };
    case 'list':
    case null:
      return { kind: 'close' };
  }
}
