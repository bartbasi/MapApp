// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { MemoryDocumentStore } from '../platform/documents';
import {
  DEFAULT_COLOR,
  MAX_NAME,
  MAX_NOTES,
  newWaypoint,
  parseWaypoint,
  serializeWaypoint,
  tidyText,
  validateWaypoint,
  WAYPOINT_TYPES,
  type Waypoint,
  type WaypointPosition,
} from './waypoint';
import { DEFAULT_WAYPOINT_VIEW, WAYPOINT_COLLECTION, WaypointLibrary } from './waypoint-library';
import { displayName, TYPE_LABEL, typeFromText, typeText } from './waypoint-text';

const AT: WaypointPosition = { lng: -88.2434, lat: 40.1164, accuracyM: 1.2, elevationM: null, source: 'gps', time: '2026-12-05T15:00:00.000Z' };
const NOW = new Date('2026-12-05T15:00:01.000Z');

function sample(over: Partial<Waypoint> = {}): Waypoint {
  return { ...newWaypoint('wp-1', AT, 'tree-stand', NOW), name: 'North stand', notes: 'Ladder on the east side.\nGood in a west wind.', ...over };
}

describe('a waypoint as data', () => {
  it('starts with its type, the type color, no name and no photo', () => {
    const w = newWaypoint('a1', AT, 'corner', NOW);
    expect(w).toMatchObject({ id: 'a1', type: 'corner', color: DEFAULT_COLOR.corner, name: '', customType: '', notes: '', photo: null });
    expect(w.createdAt).toBe('2026-12-05T15:00:01.000Z');
    expect(w.updatedAt).toBe(w.createdAt);
    expect(validateWaypoint(w)).toEqual([]);
  });

  it('goes to JSON and back unchanged', () => {
    const w = sample({ photo: { id: 'ph-1', width: 1600, height: 1200 } });
    const got = parseWaypoint(serializeWaypoint(w));
    expect(got).toEqual({ ok: true, waypoint: w });
  });

  it('every type has a default color and a name', () => {
    for (const t of WAYPOINT_TYPES) {
      expect(DEFAULT_COLOR[t]).toBeTruthy();
      expect(TYPE_LABEL[t]).toBeTruthy();
    }
  });

  it('refuses text that is not JSON', () => {
    expect(parseWaypoint('{')).toEqual({ ok: false, errors: ['not JSON'] });
  });

  it('refuses another format and a later version with one plain reason', () => {
    expect(validateWaypoint({ ...sample(), format: 'mapapp-sketch' })).toEqual(['waypoint.format: not mapapp-waypoint']);
    expect(validateWaypoint({ ...sample(), version: 2 })).toEqual(['waypoint.version: 2 is not version 1']);
  });

  it('refuses a missing field and an unknown field', () => {
    const { notes: _n, ...missing } = sample();
    expect(validateWaypoint(missing)).toContain('waypoint.notes: missing');
    expect(validateWaypoint({ ...sample(), phone: '555' })).toContain('waypoint.phone: unknown field');
  });

  it('refuses a position off the earth, a negative accuracy and a wrong source', () => {
    expect(validateWaypoint(sample({ at: { ...AT, lat: 91 } })).join()).toMatch(/waypoint\.at\.lat/);
    expect(validateWaypoint(sample({ at: { ...AT, lng: -181 } })).join()).toMatch(/waypoint\.at\.lng/);
    expect(validateWaypoint(sample({ at: { ...AT, accuracyM: -1 } })).join()).toMatch(/waypoint\.at\.accuracyM/);
    expect(validateWaypoint(sample({ at: { ...AT, source: 'guess' as never } })).join()).toMatch(/waypoint\.at\.source/);
    expect(validateWaypoint(sample({ at: { ...AT, time: 'yesterday' } })).join()).toMatch(/waypoint\.at\.time/);
  });

  it('refuses a type or color that is not on the list', () => {
    expect(validateWaypoint(sample({ type: 'blind' as never })).join()).toMatch(/waypoint\.type/);
    expect(validateWaypoint(sample({ color: 'teal' as never })).join()).toMatch(/waypoint\.color/);
  });

  it('lets only a custom waypoint carry its own type word', () => {
    expect(validateWaypoint(sample({ type: 'custom', customType: 'Gate' }))).toEqual([]);
    expect(validateWaypoint(sample({ type: 'parking', customType: 'Gate' })).join()).toMatch(/waypoint\.customType/);
  });

  it('refuses text that is too long, a line break in a name, and a control character', () => {
    expect(validateWaypoint(sample({ name: 'x'.repeat(MAX_NAME + 1) })).join()).toMatch(/waypoint\.name: longer/);
    expect(validateWaypoint(sample({ notes: 'x'.repeat(MAX_NOTES + 1) })).join()).toMatch(/waypoint\.notes: longer/);
    expect(validateWaypoint(sample({ name: 'a\nb' })).join()).toMatch(/waypoint\.name/);
    expect(validateWaypoint(sample({ notes: 'a\u0000b' })).join()).toMatch(/waypoint\.notes/);
    expect(validateWaypoint(sample({ notes: 'half \ud83d of a pair' })).join()).toMatch(/waypoint\.notes/);
    expect(validateWaypoint(sample({ notes: 'line one\n\tline two' }))).toEqual([]);
  });

  it('keeps good wind directions as compass sectors, each once, in order', () => {
    expect(newWaypoint('a', AT, 'tree-stand', NOW).goodWinds).toEqual([]);
    expect(validateWaypoint(sample({ goodWinds: [0, 1, 14, 15] }))).toEqual([]);
    expect(validateWaypoint(sample({ goodWinds: Array.from({ length: 16 }, (_, i) => i) }))).toEqual([]);
    for (const bad of [[15, 0], [0, 0], [16], [-1], [1.5], ['N'], 'N']) {
      expect(validateWaypoint(sample({ goodWinds: bad as never })).join(), JSON.stringify(bad)).toMatch(/waypoint\.goodWinds/);
    }
    const { goodWinds: _g, ...missing } = sample();
    expect(validateWaypoint(missing)).toContain('waypoint.goodWinds: missing');
  });

  it('refuses a photo with a name that could be a path, or with no size', () => {
    expect(validateWaypoint(sample({ photo: { id: '../x', width: 10, height: 10 } })).join()).toMatch(/waypoint\.photo\.id/);
    expect(validateWaypoint(sample({ photo: { id: 'p1', width: 0, height: 10 } })).join()).toMatch(/waypoint\.photo\.width/);
  });
});

describe('tidying typed or imported text', () => {
  it('makes a name one line and trims it', () => {
    expect(tidyText('  North \n stand\t ', MAX_NAME, false)).toBe('North stand');
  });

  it('keeps line breaks in notes and makes line ends the same', () => {
    expect(tidyText('one\r\ntwo\rthree  \nfour', MAX_NOTES, true)).toBe('one\ntwo\nthree\nfour');
  });

  it('takes out control characters and broken characters', () => {
    expect(tidyText('a\u0000b\u007fc', 20, false)).toBe('a b c');
    expect(tidyText('deer \ud83e here', 20, false)).toBe('deer here');
  });

  it('cuts to the length without splitting a character in two', () => {
    const s = 'ab🦌';
    expect(tidyText(s, 3, false)).toBe('ab');
    expect(tidyText(s, 4, false)).toBe(s);
    expect(validateWaypoint(sample({ name: tidyText('x'.repeat(200), MAX_NAME, false) }))).toEqual([]);
  });
});

describe('the words for a waypoint', () => {
  it('shows the name, or what it is, or "Waypoint"', () => {
    expect(displayName(sample())).toBe('North stand');
    expect(displayName(sample({ name: '' }))).toBe('Tree stand');
    expect(displayName(sample({ name: '', type: 'custom', customType: 'Gate' }))).toBe('Gate');
    expect(displayName(sample({ name: '', type: 'custom', customType: '' }))).toBe('Waypoint');
  });

  it('gives the type word and reads it back whatever the capitals', () => {
    expect(typeText(sample())).toBe('Tree stand');
    expect(typeFromText(' tree  STAND ')).toBe('tree-stand');
    expect(typeFromText('Corner or marker')).toBe('corner');
    expect(typeFromText('Other')).toBeNull();
    expect(typeFromText('Waterfall')).toBeNull();
    expect(typeFromText('')).toBeNull();
  });
});

describe('the waypoint library', () => {
  it('saves, lists newest first, and removes', async () => {
    const lib = new WaypointLibrary(new MemoryDocumentStore());
    await lib.save(sample({ id: 'a', updatedAt: '2026-12-01T00:00:00.000Z' }));
    await lib.save(sample({ id: 'b', updatedAt: '2026-12-03T00:00:00.000Z' }));
    await lib.save(sample({ id: 'c', updatedAt: '2026-12-02T00:00:00.000Z' }));
    expect((await lib.load()).map((e) => e.id)).toEqual(['b', 'c', 'a']);
    await lib.remove('c');
    expect((await lib.load()).map((e) => e.id)).toEqual(['b', 'a']);
  });

  it('lists a document it cannot read last, so it can be deleted', async () => {
    const store = new MemoryDocumentStore();
    const lib = new WaypointLibrary(store);
    await lib.save(sample({ id: 'good' }));
    await store.put(WAYPOINT_COLLECTION, 'bad', '{"format":"something else"}');
    await store.put(WAYPOINT_COLLECTION, 'other-id', serializeWaypoint(sample({ id: 'not-this' })));
    const got = await lib.load();
    expect(got.map((e) => [e.id, e.ok])).toEqual([
      ['good', true],
      ['bad', false],
      ['other-id', false],
    ]);
    await lib.remove('bad');
    expect((await lib.load()).map((e) => e.id)).toEqual(['good', 'other-id']);
  });

  it('keeps the view settings, and falls back when they do not read', async () => {
    const store = new MemoryDocumentStore();
    const lib = new WaypointLibrary(store);
    expect(await lib.loadView()).toEqual(DEFAULT_WAYPOINT_VIEW);
    await lib.saveView({ shown: false, lastType: 'parking' });
    expect(await lib.loadView()).toEqual({ shown: false, lastType: 'parking' });
    await store.put('waypoint-view', 'view', '{"shown":"no","lastType":"blind"}');
    expect(await lib.loadView()).toEqual(DEFAULT_WAYPOINT_VIEW);
  });
});
