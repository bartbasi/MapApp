// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the address search screen, the mark on the map and the map screen
// share. It lives as long as the app, so a fold or unfold, closing the
// screen, or a parcel panel opened over it keeps the text, the results and
// the mark (D39: the mark stays until the user clears it).

import type { AddressResult, AddressSearchResponse, AddressSearchService, LngLatPair, StreetSuggestion } from '../../search';
import { markLabel, preparingText } from '../../search/wording';
import { RecentSearches } from '../../search/recent';
import { withoutWeakMatch } from '../../search/weak-match';
import { searchLevel, type SearchLevel } from '../back';

/** How long typing must pause before street names are looked up. */
const SUGGEST_DELAY_MS = 120;
/** How many street names are offered under the box. */
export const SUGGESTION_COUNT = 6;

export interface Mark {
  result: AddressResult;
  /** The label beside it on the map: "About 102 N 1st St". */
  label: string;
}

export class SearchUi {
  text = $state('');
  suggestions = $state.raw<readonly StreetSuggestion[]>([]);
  response = $state.raw<AddressSearchResponse | null>(null);
  /** The result shown in the screen, or null while a list (or nothing) is shown. */
  picked = $state.raw<AddressResult | null>(null);
  /** The result marked on the map. It stays when the screen closes or goes back to the list. */
  mark = $state.raw<Mark | null>(null);
  /** Progress while the address data is made ready, or empty. */
  preparing = $state('');
  /** The last search or suggestion could not read the address data. */
  failed = $state(false);
  searching = $state(false);
  /** The search box has the focus. */
  focused = $state(false);
  /** The keyboard is up over the screen (keyboard.ts). */
  keyboardUp = $state(false);
  recent = $state.raw<readonly string[]>([]);
  /** False when remembered searches live in memory only (search/recent.ts RecentSearches.kept). */
  recentKept = $state(true);

  /** Moves the map to a picked result. Set by the map screen. */
  onShow: ((r: AddressResult) => void) | null = null;
  /** Closes the keyboard (takes the focus from the box). Set by the search screen while it is open. */
  closeKeyboard: (() => void) | null = null;

  private suggestTimer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;
  private readonly recentStore: RecentSearches;

  constructor(
    private readonly service: AddressSearchService,
    /** The middle of the map, so the nearest results come first. */
    private readonly near: () => LngLatPair | undefined,
    /** The remembered searches, kept in the platform's document store (search/recent.ts). */
    recentStore: RecentSearches,
  ) {
    this.recentStore = recentStore;
    this.recent = this.recentStore.items;
    this.recentKept = this.recentStore.kept;
    void this.recentStore.load().then((list) => {
      this.recent = list;
      this.recentKept = this.recentStore.kept;
    });
  }

  /** After a write to the store: whether the list is kept on the phone. */
  private recentWritten(): void {
    void this.recentStore.settled().then(() => (this.recentKept = this.recentStore.kept));
  }

  /** How deep the user is, for the back button (back.ts). */
  get level(): SearchLevel {
    return searchLevel({ keyboardUp: this.keyboardUp, picked: this.picked !== null, results: this.response ? this.response.results.length : null });
  }

  private progress = (p: { done: number; total: number }) => {
    this.preparing = preparingText(p.done, p.total);
  };

  /** Makes the address data ready ahead of the first search, so typing is quick. */
  prepare(): void {
    if (this.service.state === 'ready') return;
    this.service
      .index(this.progress)
      .then(() => (this.failed = false))
      .catch((e) => {
        console.warn('the address data could not be read:', e);
        this.failed = true;
      })
      .finally(() => (this.preparing = ''));
  }

  /** The text in the box changed: earlier results go, and street names are looked up after a pause. */
  input(text: string): void {
    this.text = text;
    this.response = null;
    this.picked = null;
    this.seq++;
    clearTimeout(this.suggestTimer);
    if (!text.trim()) {
      this.suggestions = [];
      return;
    }
    const seq = this.seq;
    this.suggestTimer = setTimeout(() => void this.suggest(text, seq), SUGGEST_DELAY_MS);
  }

  private async suggest(text: string, seq: number): Promise<void> {
    try {
      const near = this.near();
      const list = await this.service.suggest(text, { limit: SUGGESTION_COUNT, ...(near ? { near } : {}) }, this.progress);
      if (seq !== this.seq) return;
      this.suggestions = list;
      this.failed = false;
    } catch (e) {
      if (seq !== this.seq) return;
      console.warn('street names could not be looked up:', e);
      this.failed = true;
    } finally {
      this.preparing = '';
    }
  }

  /** Searches for the text in the box (or `text`). A single result is shown on the map at once. */
  async search(text = this.text): Promise<void> {
    const t = text.trim();
    if (!t) return;
    this.text = text;
    clearTimeout(this.suggestTimer);
    const seq = ++this.seq;
    this.suggestions = [];
    this.searching = true;
    try {
      const near = this.near();
      // A misspelt street can leave only a direction to search by: shown as no street (weak-match.ts).
      const r = withoutWeakMatch(await this.service.search(t, near ? { near } : {}, this.progress));
      if (seq !== this.seq) return;
      this.failed = false;
      this.response = r;
      this.picked = null;
      if (r.results.length > 0) {
        this.recent = this.recentStore.add(t);
        this.recentWritten();
      }
      if (r.results.length === 1) this.pick(r.results[0]!);
    } catch (e) {
      if (seq !== this.seq) return;
      console.warn('the address search failed:', e);
      this.failed = true;
    } finally {
      if (seq === this.seq) this.searching = false;
      this.preparing = '';
    }
  }

  /** A street name offered under the box: it fills the box and is searched for. */
  useSuggestion(s: StreetSuggestion): void {
    void this.search(s.fill);
  }

  /** Shows one result in the screen and marks it on the map. */
  pick(r: AddressResult): void {
    this.picked = r;
    this.mark = { result: r, label: markLabel(r.placement, this.response?.parsed.houseText ?? '', r.streetName) };
    this.onShow?.(r);
  }

  /** From a picked result back to the list. The mark stays. */
  backToList(): void {
    this.picked = null;
  }

  /** From the results back to the box, keeping the text. The mark stays. */
  backToBox(): void {
    this.seq++;
    this.response = null;
    this.picked = null;
    this.searching = false;
    if (this.text.trim()) this.input(this.text);
  }

  /** Empties the box. */
  clearText(): void {
    this.input('');
  }

  /** Shows the marked result in the screen again (from the label on the map), and the map goes back to it. */
  reopenMark(): void {
    const m = this.mark;
    if (!m) return;
    if (!this.response?.results.includes(m.result)) this.response = null;
    this.picked = m.result;
    this.onShow?.(m.result);
  }

  /** Takes the mark off the map. */
  clearMark(): void {
    this.mark = null;
  }

  forgetRecent(): void {
    this.recent = this.recentStore.clear();
    this.recentWritten();
  }
}
