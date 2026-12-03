// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { sketchBackStep, type FlowFacts, type SketchScreen } from './sketch-flow';

const base: FlowFacts = { screen: 'list', placing: null, keyboardUp: false, asking: false, dirty: false, formFrom: 'list' };
const at = (f: Partial<FlowFacts>) => sketchBackStep({ ...base, ...f });

describe('back inside the sketch tool', () => {
  it('closes the keyboard first, then dismisses a question, before anything else', () => {
    expect(at({ screen: 'describe', keyboardUp: true, asking: true, dirty: true })).toEqual({ kind: 'keyboard' });
    expect(at({ screen: 'describe', asking: true, dirty: true })).toEqual({ kind: 'dismiss' });
    expect(at({ screen: 'list', asking: true })).toEqual({ kind: 'dismiss' });
  });

  it('never leaves a form with typed text without asking', () => {
    for (const screen of ['shape', 'describe', 'part'] as const) {
      expect(at({ screen, dirty: true })).toEqual({ kind: 'ask-discard' });
      expect(at({ screen, dirty: false })).toEqual({ kind: 'screen', screen: 'list' });
      expect(at({ screen, dirty: false, formFrom: 'view' })).toEqual({ kind: 'screen', screen: 'view' });
    }
  });

  it('goes from the read-back to the text, which is kept, whether or not it is saved', () => {
    expect(at({ screen: 'check', dirty: true })).toEqual({ kind: 'screen', screen: 'describe' });
  });

  it('steps out of placing one level at a time', () => {
    expect(at({ screen: null, placing: { stage: 'mark', mode: 'gps' } })).toEqual({ kind: 'mark-choose' });
    expect(at({ screen: null, placing: { stage: 'mark', mode: 'map' } })).toEqual({ kind: 'mark-choose' });
    expect(at({ screen: null, placing: { stage: 'mark', mode: 'choose' } })).toEqual({ kind: 'leave-placing' });
    expect(at({ screen: null, placing: { stage: 'result', mode: 'choose' } })).toEqual({ kind: 'screen', screen: 'view' });
  });

  it('goes from a panel to the list, and from the list or the notice closes the tool', () => {
    expect(at({ screen: 'view' })).toEqual({ kind: 'screen', screen: 'list' });
    expect(at({ screen: 'new' })).toEqual({ kind: 'screen', screen: 'list' });
    expect(at({ screen: 'list' })).toEqual({ kind: 'close' });
    expect(at({ screen: 'notice' })).toEqual({ kind: 'close' });
  });

  it('always has a step: the press never falls through to the system', () => {
    const screens: (SketchScreen | null)[] = ['notice', 'list', 'new', 'shape', 'describe', 'check', 'part', 'view', null];
    for (const screen of screens) {
      for (const dirty of [false, true]) {
        expect(at({ screen, dirty }).kind).toMatch(/^(keyboard|dismiss|ask-discard|screen|mark-choose|leave-placing|close)$/);
      }
    }
  });
});
