// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What every document store must do (documents.ts), run against each store
// written in TypeScript. The native Android store should be held to the same.

import { describe, expect, it } from 'vitest';
import { MemoryDocumentStore, WebStorageDocumentStore, checkName, newDocumentId, type DocumentStore, type KeyValueStorage } from './documents';

/** A stand-in for the browser's storage. */
class FakeStorage implements KeyValueStorage {
  private readonly m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

const stores: [string, () => DocumentStore][] = [
  ['memory', () => new MemoryDocumentStore()],
  ['browser storage', () => new WebStorageDocumentStore(new FakeStorage())],
];

describe.each(stores)('the %s store', (_name, make) => {
  it('puts, gets, lists and deletes by id, collection by collection', async () => {
    const s = make();
    expect(await s.list('sketches')).toEqual([]);
    expect(await s.get('sketches', 'a1')).toBeNull();
    await s.put('sketches', 'a1', '{"n":1}');
    await s.put('sketches', 'b2', '{"n":2}');
    await s.put('settings', 'a1', '{"other":true}');
    expect(await s.get('sketches', 'a1')).toBe('{"n":1}');
    expect((await s.list('sketches')).sort((a, b) => a.id.localeCompare(b.id))).toEqual([
      { id: 'a1', text: '{"n":1}' },
      { id: 'b2', text: '{"n":2}' },
    ]);
    await s.put('sketches', 'a1', '{"n":3}');
    expect(await s.get('sketches', 'a1')).toBe('{"n":3}');
    await s.delete('sketches', 'a1');
    await s.delete('sketches', 'not-there');
    expect(await s.list('sketches')).toEqual([{ id: 'b2', text: '{"n":2}' }]);
    expect(await s.get('settings', 'a1')).toBe('{"other":true}');
  });

  it('refuses text that is not JSON, and names that are not safe as file names', async () => {
    const s = make();
    await expect(s.put('sketches', 'a1', 'not json')).rejects.toThrow('JSON');
    await expect(s.put('Sketches', 'a1', '{}')).rejects.toThrow('collection');
    await expect(s.put('sketches', '../a1', '{}')).rejects.toThrow('id');
    await expect(s.get('sketches', 'a/b')).rejects.toThrow('id');
    await expect(s.list('')).rejects.toThrow('collection');
  });

  it('keeps a document that a later reader may not understand, as it was given', async () => {
    const s = make();
    await s.put('sketches', 'odd', '{"format":"mapapp-sketch","version":99}');
    expect(await s.list('sketches')).toEqual([{ id: 'odd', text: '{"format":"mapapp-sketch","version":99}' }]);
  });
});

describe('the stores', () => {
  it('say whether documents outlast the session', () => {
    expect(new MemoryDocumentStore().keeps).toBe(false);
    expect(new WebStorageDocumentStore(new FakeStorage()).keeps).toBe(true);
  });

  it('keep the browser store’s keys under their own prefix, so other keys are not listed', async () => {
    const raw = new FakeStorage();
    raw.setItem('something-else', '{}');
    raw.setItem('mapapp.documents/sketchesx/a', '{}');
    const s = new WebStorageDocumentStore(raw);
    await s.put('sketches', 'a', '{}');
    expect(raw.getItem('mapapp.documents/sketches/a')).toBe('{}');
    expect(await s.list('sketches')).toEqual([{ id: 'a', text: '{}' }]);
  });

  it('make ids that are safe names and do not repeat', () => {
    const ids = new Set(Array.from({ length: 200 }, newDocumentId));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(() => checkName('sketches', id)).not.toThrow();
  });
});
