// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { waypointBackStep, type FlowFacts, type OpenedFrom, type WaypointScreen } from './waypoint-flow';

const base: FlowFacts = { screen: 'list', marking: null, keyboardUp: false, asking: false, dirty: false, editFrom: 'list', photoFrom: 'view' };
const at = (f: Partial<FlowFacts>) => waypointBackStep({ ...base, ...f });

describe('back inside the waypoint tool', () => {
  it('closes the keyboard first, then dismisses a question, before anything else', () => {
    expect(at({ screen: 'edit', keyboardUp: true, asking: true, dirty: true })).toEqual({ kind: 'keyboard' });
    expect(at({ screen: 'edit', asking: true, dirty: true })).toEqual({ kind: 'dismiss' });
    expect(at({ screen: 'view', asking: true })).toEqual({ kind: 'dismiss' });
  });

  it('never leaves the form with changes without asking', () => {
    for (const editFrom of ['list', 'view', 'map'] as const) expect(at({ screen: 'edit', dirty: true, editFrom })).toEqual({ kind: 'ask-discard' });
  });

  it('leaves an unchanged form for where it was opened from, or closes the tool after a long press', () => {
    expect(at({ screen: 'edit', editFrom: 'list' })).toEqual({ kind: 'leave-edit', to: 'list' });
    expect(at({ screen: 'edit', editFrom: 'view' })).toEqual({ kind: 'leave-edit', to: 'view' });
    expect(at({ screen: 'edit', editFrom: 'map' })).toEqual({ kind: 'leave-edit', to: 'close' });
  });

  it('steps out of marking a position: to the form for a move, to where it began for a new waypoint', () => {
    expect(at({ screen: null, marking: { purpose: 'move', from: 'edit' }, dirty: true })).toEqual({ kind: 'leave-marking', to: 'edit' });
    expect(at({ screen: null, marking: { purpose: 'new', from: 'list' } })).toEqual({ kind: 'leave-marking', to: 'list' });
    expect(at({ screen: null, marking: { purpose: 'new', from: 'map' } })).toEqual({ kind: 'leave-marking', to: 'close' });
  });

  it('goes from a large photo back to the screen it was opened from', () => {
    expect(at({ screen: 'photo', photoFrom: 'view' })).toEqual({ kind: 'screen', screen: 'view' });
    expect(at({ screen: 'photo', photoFrom: 'edit' })).toEqual({ kind: 'screen', screen: 'edit' });
  });

  it('goes from a panel or a file review to the list, and from the list closes the tool', () => {
    expect(at({ screen: 'view' })).toEqual({ kind: 'screen', screen: 'list' });
    expect(at({ screen: 'import' })).toEqual({ kind: 'screen', screen: 'list' });
    expect(at({ screen: 'list' })).toEqual({ kind: 'close' });
  });

  it('always has a step: the press never falls through to the system', () => {
    const screens: (WaypointScreen | null)[] = ['list', 'view', 'edit', 'import', 'photo', null];
    const froms: OpenedFrom[] = ['list', 'view', 'edit', 'map'];
    for (const screen of screens) {
      for (const dirty of [false, true]) {
        for (const editFrom of froms) expect(at({ screen, dirty, editFrom }).kind).toMatch(/^(keyboard|dismiss|ask-discard|leave-marking|screen|leave-edit|close)$/);
      }
    }
  });
});
