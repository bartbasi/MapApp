// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { backStep, searchLevel, type PanelName, type SearchLevel } from './back';

describe('backStep', () => {
  it('goes from picking an area back to the list, and from the list to the map', () => {
    expect(backStep('downloads', 'pick')).toEqual({ kind: 'downloads-list' });
    expect(backStep('downloads', 'list')).toEqual({ kind: 'close' });
  });

  it('never leaves the app from inside a panel', () => {
    const panels: PanelName[] = ['layers', 'details', 'sources', 'diagnostics', 'downloads', 'search', 'tools', 'sketch', 'waypoints', 'tracks'];
    const levels: SearchLevel[] = ['keyboard', 'picked', 'results', 'box'];
    for (const p of panels) {
      for (const mode of ['list', 'pick'] as const) {
        for (const measuring of [false, true]) {
          for (const sketching of [false, true]) {
            for (const marking of [false, true]) {
              for (const level of levels) expect(backStep(p, mode, measuring, level, sketching, marking).kind, `${p} ${mode} ${measuring} ${level} ${sketching} ${marking}`).not.toBe('system');
            }
          }
        }
      }
    }
  });

  it('steps out of a page opened from another panel, as its own back arrow does', () => {
    expect(backStep('sources', 'list')).toEqual({ kind: 'open', panel: 'layers' });
    expect(backStep('diagnostics', 'list')).toEqual({ kind: 'open', panel: 'sources' });
    expect(backStep('layers', 'list')).toEqual({ kind: 'close' });
    expect(backStep('details', 'pick')).toEqual({ kind: 'close' });
  });

  it('leaves the back press to the system with nothing open', () => {
    expect(backStep(null, 'list')).toEqual({ kind: 'system' });
    expect(backStep(null, 'pick')).toEqual({ kind: 'system' });
  });

  it('leaves the measuring tool, after any panel opened over it', () => {
    expect(backStep(null, 'list', true)).toEqual({ kind: 'leave-measure' });
    expect(backStep('layers', 'list', true)).toEqual({ kind: 'close' });
    expect(backStep('sources', 'list', true)).toEqual({ kind: 'open', panel: 'layers' });
    expect(backStep(null, 'list', false)).toEqual({ kind: 'system' });
  });

  it('steps out of the address search: keyboard, then a picked result, then the results, then the screen', () => {
    expect(backStep('search', 'list', false, 'keyboard')).toEqual({ kind: 'search-keyboard' });
    expect(backStep('search', 'list', false, 'picked')).toEqual({ kind: 'search-list' });
    expect(backStep('search', 'list', false, 'results')).toEqual({ kind: 'search-box' });
    expect(backStep('search', 'list', false, 'box')).toEqual({ kind: 'close' });
    expect(backStep('search', 'list')).toEqual({ kind: 'close' });
  });

  it('gives the search level to the search screen only', () => {
    expect(backStep('layers', 'list', false, 'keyboard')).toEqual({ kind: 'close' });
    expect(backStep(null, 'list', true, 'results')).toEqual({ kind: 'leave-measure' });
    expect(backStep('search', 'list', true, 'box')).toEqual({ kind: 'close' });
  });

  it('reads the search level from what the screen shows', () => {
    expect(searchLevel({ keyboardUp: true, picked: true, results: 8 })).toBe('keyboard');
    expect(searchLevel({ keyboardUp: false, picked: true, results: 8 })).toBe('picked');
    // A single result is shown at once: back goes to the box, not to a list of one.
    expect(searchLevel({ keyboardUp: false, picked: true, results: 1 })).toBe('results');
    expect(searchLevel({ keyboardUp: false, picked: false, results: 8 })).toBe('results');
    expect(searchLevel({ keyboardUp: false, picked: false, results: 0 })).toBe('results');
    expect(searchLevel({ keyboardUp: false, picked: false, results: null })).toBe('box');
  });

  it('closes the Tools panel like any panel', () => {
    expect(backStep('tools', 'list')).toEqual({ kind: 'close' });
  });

  it('hands the press to the sketch tool while it is open, after any panel opened over it while placing', () => {
    expect(backStep('sketch', 'list')).toEqual({ kind: 'sketch' });
    expect(backStep(null, 'list', false, 'box', true)).toEqual({ kind: 'sketch' });
    expect(backStep('layers', 'list', false, 'box', true)).toEqual({ kind: 'close' });
    expect(backStep('sources', 'list', false, 'box', true)).toEqual({ kind: 'open', panel: 'layers' });
  });

  it('hands the press to the waypoint tool while it is open, after any panel opened over it while marking', () => {
    expect(backStep('waypoints', 'list')).toEqual({ kind: 'waypoints' });
    expect(backStep(null, 'list', false, 'box', false, true)).toEqual({ kind: 'waypoints' });
  });

  it('gives the press to the Tracks panel while it is open, and to the recording bar while it asks a question', () => {
    expect(backStep('tracks', 'list')).toEqual({ kind: 'tracks' });
    expect(backStep(null, 'list', false, 'box', false, false, true)).toEqual({ kind: 'tracks' });
    // A recording with no question open leaves back to the system: back never stops it.
    expect(backStep(null, 'list', false, 'box', false, false, false)).toEqual({ kind: 'system' });
    expect(backStep('layers', 'list', false, 'box', false, true)).toEqual({ kind: 'close' });
    expect(backStep(null, 'list', false, 'box', false, false)).toEqual({ kind: 'system' });
  });
});
