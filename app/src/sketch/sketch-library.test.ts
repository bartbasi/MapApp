// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { MemoryDocumentStore } from '../platform/documents';
import { DEFAULT_OPTIONS, type SavedSketch } from './saved-sketch';
import { SKETCH_COLLECTION, SKETCH_VIEW_COLLECTION, SketchLibrary } from './sketch-library';

function rect(id: string, updatedAt: string): SavedSketch {
  return {
    format: 'mapapp-sketch',
    version: 1,
    id,
    name: `Lot ${id}`,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt,
    source: { kind: 'rectangle', rectangle: { frontageFt: 66, depthFt: 132, frontBearingDeg: null, start: 'front-left' } },
    placement: null,
    options: { ...DEFAULT_OPTIONS },
  };
}

describe('the sketch library', () => {
  it('saves, lists newest first and deletes', async () => {
    const store = new MemoryDocumentStore();
    const lib = new SketchLibrary(store);
    await lib.save(rect('a', '2026-12-01T10:00:00.000Z'));
    await lib.save(rect('b', '2026-12-02T10:00:00.000Z'));
    const got = await lib.load();
    expect(got.map((e) => e.id)).toEqual(['b', 'a']);
    expect(got[0]).toEqual({ id: 'b', ok: true, sketch: rect('b', '2026-12-02T10:00:00.000Z') });
    await lib.remove('b');
    expect((await lib.load()).map((e) => e.id)).toEqual(['a']);
    expect(lib.keeps).toBe(false);
  });

  it('lists a document that is not a readable sketch as unreadable, last', async () => {
    const store = new MemoryDocumentStore();
    const lib = new SketchLibrary(store);
    await lib.save(rect('a', '2026-12-01T10:00:00.000Z'));
    await store.put(SKETCH_COLLECTION, 'later', JSON.stringify({ ...rect('later', '2026-12-05T10:00:00.000Z'), version: 2 }));
    await store.put(SKETCH_COLLECTION, 'moved', JSON.stringify(rect('other-id', '2026-12-05T10:00:00.000Z')));
    const got = await lib.load();
    expect(got.map((e) => [e.id, e.ok])).toEqual([
      ['a', true],
      ['later', false],
      ['moved', false],
    ]);
    const later = got[1]!;
    expect(!later.ok && later.errors).toEqual(['version: 2 is not 1; this app cannot read it']);
    await lib.remove('later');
    expect((await lib.load()).map((e) => e.id)).toEqual(['a', 'moved']);
  });

  it('keeps the view settings, and reads a damaged one as the default', async () => {
    const store = new MemoryDocumentStore();
    const lib = new SketchLibrary(store);
    expect(await lib.loadView()).toEqual({ hidden: [], noticeSeen: false });
    await lib.saveView({ hidden: ['a'], noticeSeen: true });
    expect(await lib.loadView()).toEqual({ hidden: ['a'], noticeSeen: true });
    await store.put(SKETCH_VIEW_COLLECTION, 'view', '{"hidden":"a","noticeSeen":"yes"}');
    expect(await lib.loadView()).toEqual({ hidden: [], noticeSeen: false });
  });
});
