// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Where the system back gesture or button goes inside the Tracks panel, one
// level at a time (back.ts hands the press here while the panel is open):
// - the keyboard closes first;
// - a question on screen (stop the recording? delete? leave without
//   saving?) is dismissed, and what the user typed stays;
// - the form for a track's name, notes and color, with changes not saved,
//   asks before they are thrown away; with none it goes back to the track's
//   panel;
// - a track's panel goes back to the list;
// - the list closes the panel.
// A recording is never stopped or paused by a back press. Nothing here gives
// the press to the system.

export type TrackScreen = 'list' | 'view' | 'edit';

export interface TrackFlowFacts {
  screen: TrackScreen;
  keyboardUp: boolean;
  /** A question is on screen. */
  asking: boolean;
  /** The form holds changes that are not saved. */
  dirty: boolean;
}

export type TrackStep = { kind: 'keyboard' } | { kind: 'dismiss' } | { kind: 'ask-discard' } | { kind: 'screen'; screen: TrackScreen } | { kind: 'close' };

export function trackBackStep(f: TrackFlowFacts): TrackStep {
  if (f.keyboardUp) return { kind: 'keyboard' };
  if (f.asking) return { kind: 'dismiss' };
  switch (f.screen) {
    case 'edit':
      return f.dirty ? { kind: 'ask-discard' } : { kind: 'screen', screen: 'view' };
    case 'view':
      return { kind: 'screen', screen: 'list' };
    case 'list':
      return { kind: 'close' };
  }
}
