// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the system back gesture or button does, for every panel, in one place.
// Back steps out of the screen the user is in, one level at a time; with no
// panel open it is left to the system (on Android, the app goes to the
// background). It never leaves the app from inside a panel. The measuring
// tool counts as a level below the panels: back closes a panel opened over
// it first, then leaves the tool, and only then goes to the system.
//
// The Tools panel (the measuring tool and the sketch tool) closes like any
// panel. While the sketch tool is open, in its panel or placing on the map,
// the press goes to the tool, which steps back one level at a time
// (sketch/sketch-flow.ts) and closes itself at its top level. A panel opened
// over the tool while placing closes first.
//
// The waypoint tool works the same way: while it is open, in its panel or
// marking a position on the map, the press goes to the tool
// (waypoints/waypoint-flow.ts), which closes itself at its top level.
//
// The Tracks panel works the same way (tracks/track-flow.ts). With no panel
// open, the bar of a recording asking "Stop recording?" takes the press and
// dismisses the question. Back never stops or pauses a recording.
//
// The address search steps out in this order: the keyboard, then a result
// picked from several (back to the list), then the results (back to the
// search box, with the text kept), then the screen. A mark left on the map
// stays: only its own clear control removes it.
//
// The Android shell asks the page by calling window.mapappBack(), which runs
// the step and returns true when the page used the back press, or false when
// the system should have it. In a browser the Escape key does the same.

export type PanelName = 'layers' | 'details' | 'sources' | 'diagnostics' | 'downloads' | 'search' | 'tools' | 'sketch' | 'waypoints' | 'tracks';

/**
 * How deep the user is in the address search, deepest first:
 * the keyboard is up; a result picked from a list of several is shown;
 * results (or a single result) are shown; only the search box is shown.
 */
export type SearchLevel = 'keyboard' | 'picked' | 'results' | 'box';

/** The search level from what the search screen shows. */
export function searchLevel(s: { keyboardUp: boolean; picked: boolean; results: number | null }): SearchLevel {
  if (s.keyboardUp) return 'keyboard';
  if (s.picked && s.results !== null && s.results > 1) return 'picked';
  if (s.results !== null || s.picked) return 'results';
  return 'box';
}

export type BackStep =
  /** Picking an area: back to the list of downloads. */
  | { kind: 'downloads-list' }
  /** A page opened from another panel: back to that panel. */
  | { kind: 'open'; panel: PanelName }
  /** A panel at its first page: close it, back to the map. */
  | { kind: 'close' }
  /** The measuring tool, with no panel over it: leave the tool. */
  | { kind: 'leave-measure' }
  /** The address search with the keyboard up: close the keyboard. */
  | { kind: 'search-keyboard' }
  /** A result picked from several: back to the list of results. */
  | { kind: 'search-list' }
  /** Results shown: back to the search box, keeping the text. */
  | { kind: 'search-box' }
  /** The sketch tool is open: it takes the press and steps back inside itself. */
  | { kind: 'sketch' }
  /** The waypoint tool is open: it takes the press and steps back inside itself. */
  | { kind: 'waypoints' }
  /** The Tracks panel is open, or the recording bar asks a question: the tracks take the press. */
  | { kind: 'tracks' }
  /** Nothing open: the system has the back press. */
  | { kind: 'system' };

export function backStep(
  panel: PanelName | null,
  downloadsMode: 'list' | 'pick',
  measuring = false,
  searchLevel: SearchLevel = 'box',
  sketching = false,
  markingWaypoint = false,
  trackBarAsking = false,
): BackStep {
  switch (panel) {
    case 'tracks':
      return { kind: 'tracks' };
    case 'sketch':
      return { kind: 'sketch' };
    case 'waypoints':
      return { kind: 'waypoints' };
    case 'tools':
      return { kind: 'close' };
    case 'search':
      if (searchLevel === 'keyboard') return { kind: 'search-keyboard' };
      if (searchLevel === 'picked') return { kind: 'search-list' };
      if (searchLevel === 'results') return { kind: 'search-box' };
      return { kind: 'close' };
    case null:
      if (sketching) return { kind: 'sketch' };
      if (markingWaypoint) return { kind: 'waypoints' };
      if (trackBarAsking) return { kind: 'tracks' };
      return measuring ? { kind: 'leave-measure' } : { kind: 'system' };
    case 'downloads':
      return downloadsMode === 'pick' ? { kind: 'downloads-list' } : { kind: 'close' };
    case 'sources':
      return { kind: 'open', panel: 'layers' };
    case 'diagnostics':
      return { kind: 'open', panel: 'sources' };
    case 'layers':
    case 'details':
      return { kind: 'close' };
  }
}
