// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { RECENT_KEY, RECENT_LIMIT, RecentSearches, parseRecent, tidySearch, withRecent, type TextStore } from './recent';

class MemoryStore implements TextStore {
  readonly data = new Map<string, string>();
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

  it('reads back only a list of text', () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent('not json')).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent('["x", 3, "", " y "]')).toEqual(['x', 'y']);
  });

  it('is kept in the store given and survives a new start', () => {
    const store = new MemoryStore();
    const a = new RecentSearches(store);
    a.add('102 N Neil St');
    a.add('Main St 61801');
    expect(JSON.parse(store.data.get(RECENT_KEY)!)).toEqual(['Main St 61801', '102 N Neil St']);
    const b = new RecentSearches(store);
    expect(b.items).toEqual(['Main St 61801', '102 N Neil St']);
    expect(b.kept).toBe(true);
    b.clear();
    expect(store.data.has(RECENT_KEY)).toBe(false);
    expect(new RecentSearches(store).items).toEqual([]);
  });

  it('lives in memory when the store refuses, and says so', () => {
    const refusing: TextStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {},
    };
    const r = new RecentSearches(refusing);
    r.add('1 A St');
    expect(r.items).toEqual(['1 A St']);
    expect(r.kept).toBe(false);
    const none = new RecentSearches(null);
    none.add('2 B St');
    expect(none.items).toEqual(['2 B St']);
    expect(none.kept).toBe(false);
  });
});
