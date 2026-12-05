// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { trackBackStep, type TrackFlowFacts } from './track-flow';

const f = (o: Partial<TrackFlowFacts>): TrackFlowFacts => ({ screen: 'list', keyboardUp: false, asking: false, dirty: false, ...o });

describe('back inside the Tracks panel', () => {
  it('closes the keyboard first, then a question, and keeps what was typed', () => {
    expect(trackBackStep(f({ screen: 'edit', keyboardUp: true, asking: true, dirty: true }))).toEqual({ kind: 'keyboard' });
    expect(trackBackStep(f({ screen: 'edit', asking: true, dirty: true }))).toEqual({ kind: 'dismiss' });
    expect(trackBackStep(f({ screen: 'list', asking: true }))).toEqual({ kind: 'dismiss' });
  });

  it('asks before throwing away changes to a track’s name, notes or color', () => {
    expect(trackBackStep(f({ screen: 'edit', dirty: true }))).toEqual({ kind: 'ask-discard' });
    expect(trackBackStep(f({ screen: 'edit' }))).toEqual({ kind: 'screen', screen: 'view' });
  });

  it('steps from a track’s panel to the list, and closes the panel from the list', () => {
    expect(trackBackStep(f({ screen: 'view' }))).toEqual({ kind: 'screen', screen: 'list' });
    expect(trackBackStep(f({ screen: 'list' }))).toEqual({ kind: 'close' });
  });
});
