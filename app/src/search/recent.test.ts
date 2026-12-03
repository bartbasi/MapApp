// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { MemoryDocumentStore, WebStorageDocumentStore, type DocumentStore, type KeyValueStorage } from '../platform/documents';
import { LEGACY_RECENT_KEY, RECENT_COLLECTION, RECENT_ID, RECENT_LIMIT, RecentSearches, parseRecent, serializeRecent, tidySearch, withRecent } from './recent';

/** A key-value storage in memory, standing in for a browser's or the WebView's storage. */
class MapStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

/** A document store that keeps documents after the app closes, as the phone's does. */
function keepingStore(): DocumentStore {
  return new WebStorageDocumentStore(new MapStorage());
}

describe('remembered searches', () => {
  it('tidies spaces and keeps nothing empty', () => {
    expect(tidySearch('  102  n neil st ')).toBe('102 n neil st');
    expect(withRecent(['a'], '   ')).toEqual(['a']);
  });

  it('puts the newest first, once, whatever its case, and keeps only the limit', () => {
    let list: string[] = [];
    for (const t of ['1 A St', '2 B St', '1 a st']) list = withRecent(list, t);
    expect(list).toEqual(['1 a st', '2 B St']);
    for (let i = 0; i < 10; i++) list = withRecent(list, `${i} C St`);
    expect(list).toHaveLength(RECENT_LIMIT);
    expect(list[0]).toBe('9 C St');
  });

  it('reads back only its own document with a list of text', () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent('not json')).toEqual([]);
    expect(parseRecent('["x"]')).toEqual([]);
    expect(parseRecent('{"format":"something-else","items":["x"]}')).toEqual([]);
    expect(parseRecent('{"format":"mapapp-recent-searches","version":1,"items":["x", 3, "", " y "]}')).toEqual(['x', 'y']);
    expect(parseRecent(serializeRecent(['102 N Neil St']))).toEqual(['102 N Neil St']);
  });

  it('is kept as one document in the document store and survives a new start', async () => {
    const store = keepingStore();
    const a = new RecentSearches(store, null);
    expect(await a.load()).toEqual([]);
    a.add('102 N Neil St');
    a.add('Main St 61801');
    await a.settled();
    expect(a.kept).toBe(true);
    const docs = await store.list(RECENT_COLLECTION);
    expect(docs.map((d) => d.id)).toEqual([RECENT_ID]);
    expect(parseRecent(docs[0]!.text)).toEqual(['Main St 61801', '102 N Neil St']);

    const b = new RecentSearches(store, null);
    expect(await b.load()).toEqual(['Main St 61801', '102 N Neil St']);
    b.clear();
    await b.settled();
    expect(await store.list(RECENT_COLLECTION)).toEqual([]);
    expect(await new RecentSearches(store, null).load()).toEqual([]);
  });

  it('keeps a search made before the kept list was read, in front of it', async () => {
    const store = keepingStore();
    await store.put(RECENT_COLLECTION, RECENT_ID, serializeRecent(['1 A St', '2 B St']));
    const r = new RecentSearches(store, null);
    r.add('3 C St');
    expect(await r.load()).toEqual(['3 C St', '1 A St', '2 B St']);
  });

  it('never uses the WebView storage: the old key is removed, and nothing is read from it', async () => {
    const web = new MapStorage();
    web.setItem(LEGACY_RECENT_KEY, '["1 Old St"]');
    web.setItem('mapapp.other', 'kept');
    const store = keepingStore();
    const r = new RecentSearches(store, web);
    expect(web.data.has(LEGACY_RECENT_KEY)).toBe(false);
    expect(web.data.get('mapapp.other')).toBe('kept');
    expect(await r.load()).toEqual([]);
    r.add('2 New St');
    await r.settled();
    expect([...web.data.keys()]).toEqual(['mapapp.other']);
  });

  it('lasts the session only where there is no store, or a session-only one, and says so', async () => {
    const none = new RecentSearches(null, null);
    await none.load();
    none.add('2 B St');
    await none.settled();
    expect(none.items).toEqual(['2 B St']);
    expect(none.kept).toBe(false);

    const session = new RecentSearches(new MemoryDocumentStore(), null);
    await session.load();
    session.add('3 C St');
    await session.settled();
    expect(session.items).toEqual(['3 C St']);
    expect(session.kept).toBe(false);
  });

  it('keeps the list in memory and says it is not kept when a write fails', async () => {
    const failing: DocumentStore = {
      keeps: true,
      list: async () => [],
      get: async () => null,
      put: async () => {
        throw new Error('no space');
      },
      delete: async () => {},
    };
    const r = new RecentSearches(failing, null);
    await r.load();
    expect(r.kept).toBe(true);
    r.add('1 A St');
    await r.settled();
    expect(r.items).toEqual(['1 A St']);
    expect(r.kept).toBe(false);
  });

  it('reads a store that cannot be read as an empty list', async () => {
    const broken: DocumentStore = {
      keeps: true,
      list: async () => [],
      get: async () => {
        throw new Error('storage failure');
      },
      put: async () => {},
      delete: async () => {},
    };
    const r = new RecentSearches(broken, null);
    expect(await r.load()).toEqual([]);
    expect(r.kept).toBe(false);
  });
});
