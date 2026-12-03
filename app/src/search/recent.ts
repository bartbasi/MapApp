// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The last few address searches, offered when the search box is empty.
//
// A list of addresses someone looked up is the user's own data, so it is
// kept like a saved sketch (D9, D43): one small document in the platform's
// document store (platform/documents.ts), collection "recent-searches", id
// "address". On Android that is a file in the app's private storage. Where
// the platform has no store, or its store lasts the session only, the list
// lives in memory until the app closes and `kept` is false, so the screen
// says "Kept until the app is closed". Nothing here is sent anywhere.
//
// Earlier versions kept the list in the WebView's own storage under
// LEGACY_RECENT_KEY. Nothing is carried over: that key is removed the first
// time this runs.

import type { DocumentStore } from '../platform/documents';

/** The document's place in the store. */
export const RECENT_COLLECTION = 'recent-searches';
export const RECENT_ID = 'address';

/** Where earlier versions kept the list, in the WebView's storage. Removed, not read. */
export const LEGACY_RECENT_KEY = 'mapapp.addressSearch.recent.v1';

/** How many searches are kept. */
export const RECENT_LIMIT = 6;

const FORMAT = 'mapapp-recent-searches';

/** The part of the Web Storage interface needed to remove the old key. */
export interface LegacyStore {
  removeItem(key: string): void;
}

/** A search as it is kept: the text, tidied. Empty for text not worth keeping. */
export function tidySearch(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** The list with `text` first, any earlier copy of it (in any case) taken out, and at most `limit` kept. */
export function withRecent(list: readonly string[], text: string, limit = RECENT_LIMIT): string[] {
  const t = tidySearch(text);
  if (!t) return [...list].slice(0, limit);
  const key = t.toLowerCase();
  return [t, ...list.filter((s) => s.toLowerCase() !== key)].slice(0, Math.max(0, limit));
}

/** The kept document's text for a list. */
export function serializeRecent(list: readonly string[]): string {
  return JSON.stringify({ format: FORMAT, version: 1, items: list });
}

/** Reads a kept document, dropping anything that is not a list of text. */
export function parseRecent(raw: string | null, limit = RECENT_LIMIT): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null || (v as { format?: unknown }).format !== FORMAT) return [];
    const items = (v as { items?: unknown }).items;
    if (!Array.isArray(items)) return [];
    return items.filter((s): s is string => typeof s === 'string').map(tidySearch).filter(Boolean).slice(0, limit);
  } catch {
    return [];
  }
}

/**
 * The remembered searches. `store` is the platform's document store, or
 * null where it has none. The list is read by load(); a search added
 * before that finishes is kept in front of what is read.
 */
export class RecentSearches {
  private list: string[] = [];
  /** Searches added this session, newest first, to put in front of what load() reads. */
  private added: string[] = [];
  private writes: Promise<void> = Promise.resolve();
  /** False when the list lasts until the app closes: no store, a session-only store, or a write that failed. */
  kept: boolean;

  constructor(
    private readonly store: DocumentStore | null,
    legacy: LegacyStore | null = defaultLegacyStore(),
  ) {
    this.kept = !!store?.keeps;
    // The list once kept in the WebView's storage is removed, not carried over (D43).
    try {
      legacy?.removeItem(LEGACY_RECENT_KEY);
    } catch {
      // Nothing to remove, or storage that cannot be reached: either way nothing is kept there.
    }
  }

  get items(): readonly string[] {
    return this.list;
  }

  /** Reads the kept list. Never throws: a list that cannot be read is an empty one. */
  async load(): Promise<readonly string[]> {
    if (!this.store) return this.list;
    let raw: string | null = null;
    try {
      raw = await this.store.get(RECENT_COLLECTION, RECENT_ID);
    } catch {
      this.kept = false;
    }
    let list = parseRecent(raw);
    for (const t of [...this.added].reverse()) list = withRecent(list, t);
    this.list = list;
    return this.list;
  }

  /** Puts a search first and keeps the list. The list is updated at once; the write follows. */
  add(text: string): readonly string[] {
    this.list = withRecent(this.list, text);
    this.added = withRecent(this.added, text);
    this.write(() => this.store!.put(RECENT_COLLECTION, RECENT_ID, serializeRecent(this.list)));
    return this.list;
  }

  /** Forgets every search, on this phone too. */
  clear(): readonly string[] {
    this.list = [];
    this.added = [];
    this.write(() => this.store!.delete(RECENT_COLLECTION, RECENT_ID));
    return this.list;
  }

  /** Waits for the writes started so far (for tests and for a screen that must know). */
  settled(): Promise<void> {
    return this.writes;
  }

  private write(op: () => Promise<void>): void {
    if (!this.store) return;
    // One write at a time, in order, so an older list never lands after a newer one.
    this.writes = this.writes.then(op).then(
      () => {
        this.kept = !!this.store?.keeps;
      },
      () => {
        this.kept = false;
      },
    );
  }
}

function defaultLegacyStore(): LegacyStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
