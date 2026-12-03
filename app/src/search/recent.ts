// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The last few address searches, offered when the search box is empty. They
// are kept in the web view's local storage, which stays on this phone, as the
// downloads screen keeps its own small notes (ui/downloads/DownloadsScreen.svelte).
// Nothing here is sent anywhere. A storage that cannot be read or written
// (a private browser window, a full disk) leaves the list in memory only.

/** The storage key. The version lets a later format start fresh. */
export const RECENT_KEY = 'mapapp.addressSearch.recent.v1';

/** How many searches are kept. */
export const RECENT_LIMIT = 6;

/** The part of the Storage interface this needs. */
export interface TextStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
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

/** Reads a kept list, dropping anything that is not a list of text. */
export function parseRecent(raw: string | null, limit = RECENT_LIMIT): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v.filter((s): s is string => typeof s === 'string').map(tidySearch).filter(Boolean).slice(0, limit);
  } catch {
    return [];
  }
}

/**
 * The remembered searches. `store` is the page's localStorage by default;
 * when it is missing or refuses, the list lives in memory for this session
 * and `kept` says so.
 */
export class RecentSearches {
  private list: string[];
  /** False when the list could not be written to the phone's storage. */
  kept = true;

  constructor(private readonly store: TextStore | null = defaultStore()) {
    let raw: string | null = null;
    try {
      raw = store?.getItem(RECENT_KEY) ?? null;
    } catch {
      this.kept = false;
    }
    if (!store) this.kept = false;
    this.list = parseRecent(raw);
  }

  get items(): readonly string[] {
    return this.list;
  }

  add(text: string): readonly string[] {
    this.list = withRecent(this.list, text);
    this.save();
    return this.list;
  }

  clear(): readonly string[] {
    this.list = [];
    try {
      this.store?.removeItem(RECENT_KEY);
    } catch {
      this.kept = false;
    }
    return this.list;
  }

  private save(): void {
    if (!this.store) return;
    try {
      this.store.setItem(RECENT_KEY, JSON.stringify(this.list));
      this.kept = true;
    } catch {
      this.kept = false;
    }
  }
}

function defaultStore(): TextStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
