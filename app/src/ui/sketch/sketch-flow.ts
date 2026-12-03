// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Where the system back gesture or button goes inside the sketch tool, one
// level at a time (back.ts hands the press here while the tool is open):
// - the keyboard closes first;
// - a question on screen (leave without saving? delete?) is dismissed, and
//   what the user typed stays;
// - a form with typed text that is not saved asks before it is left, so
//   typed text is never lost without asking;
// - the read-back of a description goes back to its text;
// - marking a point by GPS or on the map goes back to the choice of how;
// - the choice goes back to the screen placing was started from, with its
//   form as it was; the saved sketch keeps its earlier placement;
// - the result of placing goes to the sketch's panel;
// - a sketch's panel, a form opened from the list and the choice of kind go
//   back to the list; a form opened from a sketch's panel goes back to it;
// - the list, and the notice shown on first use, close the tool.
// Nothing here ever gives the press to the system: the tool is left by
// closing it, and the map is what shows then.

export type SketchScreen = 'notice' | 'list' | 'new' | 'shape' | 'describe' | 'check' | 'part' | 'view';

export type MarkMode = 'choose' | 'gps' | 'map';

export interface FlowFacts {
  /** The screen in the panel, or null while placing on the map. */
  screen: SketchScreen | null;
  /** Placing on the map: marking a point, or the result. */
  placing: { stage: 'mark' | 'result'; mode: MarkMode } | null;
  keyboardUp: boolean;
  /** A question on screen. */
  asking: boolean;
  /** The form has typed text that is not saved. */
  dirty: boolean;
  /** The screen a form was opened from. */
  formFrom: 'list' | 'view';
}

export type SketchStep =
  | { kind: 'keyboard' }
  | { kind: 'dismiss' }
  | { kind: 'ask-discard' }
  | { kind: 'screen'; screen: SketchScreen }
  | { kind: 'mark-choose' }
  | { kind: 'leave-placing' }
  | { kind: 'close' };

export function sketchBackStep(f: FlowFacts): SketchStep {
  if (f.keyboardUp) return { kind: 'keyboard' };
  if (f.asking) return { kind: 'dismiss' };
  if (f.placing) {
    if (f.placing.stage === 'result') return { kind: 'screen', screen: 'view' };
    return f.placing.mode === 'choose' ? { kind: 'leave-placing' } : { kind: 'mark-choose' };
  }
  switch (f.screen) {
    case 'check':
      return { kind: 'screen', screen: 'describe' };
    case 'shape':
    case 'describe':
    case 'part':
      return f.dirty ? { kind: 'ask-discard' } : { kind: 'screen', screen: f.formFrom };
    case 'view':
    case 'new':
      return { kind: 'screen', screen: 'list' };
    case 'list':
    case 'notice':
    case null:
      return { kind: 'close' };
  }
}
