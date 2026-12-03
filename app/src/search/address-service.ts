// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The address search as the screens use it. The index is built on the first
// search or suggestion, not at start, and kept until the installed address
// archives change; a build in progress reports how far it is to everyone
// waiting on it. Given the archives of each new data session
// (map/data-session.ts), it rebuilds only when the address archives
// themselves differ (their ids, build dates or sizes).

import type { OpenArchive } from '../map/archives';
import type { AddressIndex } from './address-index';
import { addressArchivesFrom, archiveListSignature, buildAddressIndex, type AddressArchive, type BuildProgress, type BuildReport } from './address-archives';
import { searchAddress, type AddressSearchResponse, type SearchOptions } from './address-search';
import { suggestStreets, type StreetSuggestion, type SuggestOptions } from './suggest';

export type ProgressListener = (p: BuildProgress) => void;

export type IndexState = 'not-built' | 'building' | 'ready' | 'failed';

export class AddressSearchService {
  private archives: readonly AddressArchive[] = [];
  private signature = '';
  private building: { signature: string; promise: Promise<BuildReport>; abort: AbortController } | null = null;
  private report: BuildReport | null = null;
  private failure: unknown = null;
  private readonly listeners = new Set<ProgressListener>();
  private lastProgress: BuildProgress = { done: 0, total: 0 };

  constructor(private readonly options: { concurrency?: number } = {}) {}

  /** Takes a data session's open archives. Keeps the index when the address archives are the same. */
  setOpenArchives(archives: readonly OpenArchive[]): void {
    this.setArchives(addressArchivesFrom(archives));
  }

  /** Takes the address archives, in lookup order. */
  setArchives(archives: readonly AddressArchive[]): void {
    const sig = archiveListSignature(archives);
    this.archives = archives;
    if (sig === this.signature) return;
    this.signature = sig;
    this.report = null;
    this.failure = null;
    this.building?.abort.abort();
    this.building = null;
  }

  get state(): IndexState {
    if (this.report) return 'ready';
    if (this.building) return 'building';
    return this.failure ? 'failed' : 'not-built';
  }

  /** The finished build, or null before it is done: the index, the archives that failed, tiles read and time taken. */
  get lastReport(): BuildReport | null {
    return this.report;
  }

  /** The index, building it if needed. `onProgress` hears the build's progress while it runs. */
  async index(onProgress?: ProgressListener): Promise<AddressIndex> {
    if (this.report) return this.report.index;
    if (onProgress) {
      this.listeners.add(onProgress);
      onProgress(this.lastProgress);
    }
    try {
      for (;;) {
        const b = this.building ?? this.start();
        try {
          const report = await b.promise;
          if (this.building === b) {
            this.report = report;
            this.building = null;
          }
          if (this.signature === b.signature) return report.index;
        } catch (e) {
          // Superseded by a change of archives: wait for the new build instead.
          if (this.signature !== b.signature) continue;
          throw e;
        }
      }
    } finally {
      if (onProgress) this.listeners.delete(onProgress);
    }
  }

  private start(): NonNullable<AddressSearchService['building']> {
    const abort = new AbortController();
    const signature = this.signature;
    this.lastProgress = { done: 0, total: 0 };
    this.failure = null;
    const promise = buildAddressIndex(this.archives, {
      signal: abort.signal,
      ...(this.options.concurrency !== undefined ? { concurrency: this.options.concurrency } : {}),
      onProgress: (p) => {
        if (this.signature !== signature) return;
        this.lastProgress = p;
        for (const l of this.listeners) l(p);
      },
    });
    const b = { signature, promise, abort };
    promise.catch((e) => {
      if (this.building === b) {
        this.building = null;
        this.failure = e;
      }
    });
    this.building = b;
    return b;
  }

  /** Searches for typed text. Builds the index first if needed. */
  async search(text: string, options: SearchOptions = {}, onProgress?: ProgressListener): Promise<AddressSearchResponse> {
    return searchAddress(await this.index(onProgress), text, options);
  }

  /** Street names for the text typed so far. Builds the index first if needed. */
  async suggest(text: string, options: SuggestOptions = {}, onProgress?: ProgressListener): Promise<StreetSuggestion[]> {
    return suggestStreets(await this.index(onProgress), text, options);
  }
}
