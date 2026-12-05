// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the Wind section of a waypoint's panel keeps (WindSection.svelte). It
// lives as long as the app, so a request still running when the panel is
// left, or a fold, keeps its result.
//
// - A forecast is fetched only when the user taps for it: never when a panel
//   opens, never in the background (D13, D21). The first time ever, the user
//   is told what is sent and confirms (wind-note.ts).
// - The last forecast of each waypoint is kept as a document (wind/
//   saved-forecast.ts) and shown with its age, offline too.
// - The good wind directions are a field of the waypoint (`goodWinds`). They
//   are saved through the waypoint tool, which keeps any edit in progress.
// - A deleted waypoint's forecast is removed with it. At start, once every
//   waypoint has been read, forecasts whose waypoint is gone are removed.

import type { DocumentStore } from '../../platform/documents';
import type { Waypoint } from '../../waypoints/waypoint';
import type { Sector } from '../../wind/compass';
import type { WeatherGet, WindFailure } from '../../wind/nws';
import { ForecastStore, type SavedForecast } from '../../wind/saved-forecast';
import { fetchAndKeep } from './fetch-and-keep';
import { readNoteSeen, saveNoteSeen } from './wind-note';
import { toggleSector } from './wind-view';

/** What the wind screens need from the waypoint tool (ui/waypoints/waypoints-ui.svelte.ts). */
export interface WaypointAccess {
  get(id: string): Waypoint | null;
  /** Saves the waypoint with these good wind directions and a new `updatedAt`. False when it could not be saved. */
  setGoodWinds(id: string, sectors: Sector[]): Promise<boolean>;
}

export interface Marking {
  id: string;
  sectors: Sector[];
}

const without = <T>(rec: Record<string, T>, id: string): Record<string, T> => {
  const { [id]: _gone, ...rest } = rec;
  return rest;
};

export class WindUi {
  /** The request to the weather service. Replaceable in development, to stand in for the service. */
  get: WeatherGet;
  /** The clock. Replaceable in development, to see an old forecast. */
  clock: () => number = () => Date.now();
  /** The time the screens show the forecast at; moved on by tick(). */
  nowMs = $state(Date.now());

  private readonly forecasts: ForecastStore;
  /** The saved forecast of each waypoint opened so far: null for none, absent until read. */
  saved = $state.raw<Record<string, SavedForecast | null>>({});
  /** Waypoints whose forecast is being fetched. */
  busy = $state.raw<string[]>([]);
  /** Why the last fetch for a waypoint failed, until the next one. */
  failures = $state.raw<Record<string, WindFailure>>({});
  /** Waypoints whose last forecast could not be stored. */
  notKept = $state.raw<Record<string, true>>({});

  /** The user has confirmed what a forecast sends. */
  noteSeen = $state(false);
  /** The waypoint whose first forecast waits on the note being confirmed. */
  askingFor = $state<string | null>(null);

  /** The compass is open to mark good winds, for this waypoint, with the marks so far. */
  marking = $state.raw<Marking | null>(null);
  markSaving = $state(false);
  markFailed = $state(false);
  /** The waypoint whose every forecast hour is shown, not only the first ones. */
  allHoursFor = $state<string | null>(null);

  /** How many forecasts were asked for since the app started, for checks. */
  requests = 0;

  constructor(
    get: WeatherGet,
    private readonly store: DocumentStore,
    private readonly waypoints: WaypointAccess,
  ) {
    this.get = get;
    this.forecasts = new ForecastStore(store);
  }

  /** True when forecasts outlast the app closing. */
  get keeps(): boolean {
    return this.forecasts.keeps;
  }

  async start(): Promise<void> {
    try {
      this.noteSeen = (await readNoteSeen(this.store)) || this.noteSeen;
    } catch (e) {
      console.warn('the wind note setting could not be read:', e);
    }
  }

  tick(): void {
    this.nowMs = this.clock();
  }

  isBusy(id: string): boolean {
    return this.busy.includes(id);
  }

  /** A waypoint's panel opened: its saved forecast is read from the phone (no request leaves it). */
  async open(id: string): Promise<void> {
    this.tick();
    if (this.marking && this.marking.id !== id) this.cancelMarking();
    if (this.allHoursFor !== id) this.allHoursFor = null;
    if (this.askingFor !== id) this.askingFor = null;
    // Why an earlier try failed is old news when the panel is opened again: the connection may be back.
    if (!this.isBusy(id)) this.failures = without(this.failures, id);
    if (id in this.saved) return;
    let f: SavedForecast | null = null;
    try {
      f = await this.forecasts.load(id);
    } catch (e) {
      console.warn(`the saved forecast of ${id} could not be read:`, e);
    }
    // A fetch that finished meanwhile wins.
    if (!(id in this.saved)) this.saved = { ...this.saved, [id]: f };
  }

  /** The button: asks about the note the first time, then fetches. */
  async fetch(id: string): Promise<void> {
    if (this.isBusy(id)) return;
    if (!this.noteSeen) {
      this.askingFor = id;
      return;
    }
    const w = this.waypoints.get(id);
    if (!w) return;
    this.askingFor = null;
    this.busy = [...this.busy, id];
    this.failures = without(this.failures, id);
    this.requests++;
    try {
      const got = await fetchAndKeep(this.get, this.forecasts, {
        waypointId: id,
        at: { lat: w.at.lat, lng: w.at.lng },
        now: new Date(this.clock()),
        earlier: this.saved[id] ?? null,
        stillThere: () => this.waypoints.get(id) !== null,
      });
      this.tick();
      if (!got.ok) {
        if (got.reason !== 'gone') {
          console.info(`no wind forecast for ${id}: ${got.reason}, ${got.detail}`);
          this.failures = { ...this.failures, [id]: got.reason };
        }
        return;
      }
      this.saved = { ...this.saved, [id]: got.saved };
      this.notKept = got.kept ? without(this.notKept, id) : { ...this.notKept, [id]: true };
    } finally {
      this.busy = this.busy.filter((x) => x !== id);
    }
  }

  /** "Get the forecast" under the note: remembered, then the forecast is fetched. */
  async confirmNote(): Promise<void> {
    const id = this.askingFor;
    this.noteSeen = true;
    this.askingFor = null;
    try {
      await saveNoteSeen(this.store);
    } catch (e) {
      // Asked again next time the app starts; nothing is lost.
      console.warn('the wind note setting could not be saved:', e);
    }
    if (id) await this.fetch(id);
  }

  /** "Not now" under the note: nothing is sent. */
  declineNote(): void {
    this.askingFor = null;
  }

  // ------------------------------------------------------------ good winds

  startMarking(id: string): void {
    const w = this.waypoints.get(id);
    if (!w) return;
    this.marking = { id, sectors: [...w.goodWinds] };
    this.markFailed = false;
  }

  toggle(s: Sector): void {
    if (this.marking) this.marking = { ...this.marking, sectors: toggleSector(this.marking.sectors, s) };
  }

  clearMarks(): void {
    if (this.marking) this.marking = { ...this.marking, sectors: [] };
  }

  cancelMarking(): void {
    this.marking = null;
    this.markFailed = false;
    this.markSaving = false;
  }

  async saveMarks(): Promise<void> {
    const m = this.marking;
    if (!m || this.markSaving) return;
    this.markSaving = true;
    this.markFailed = false;
    try {
      const ok = await this.waypoints.setGoodWinds(m.id, m.sectors);
      if (this.marking !== m) return;
      if (ok) this.marking = null;
      else this.markFailed = true;
    } finally {
      this.markSaving = false;
    }
  }

  // ------------------------------------------------------------ tidying

  /** A waypoint was deleted: its saved forecast goes too. */
  async forget(id: string): Promise<void> {
    this.saved = without(this.saved, id);
    this.failures = without(this.failures, id);
    this.notKept = without(this.notKept, id);
    if (this.marking?.id === id) this.cancelMarking();
    if (this.askingFor === id) this.askingFor = null;
    try {
      await this.forecasts.remove(id);
    } catch (e) {
      // Left behind, it is removed at the next start.
      console.warn(`the forecast of ${id} could not be removed:`, e);
    }
  }

  /** At start, once every waypoint has been read: removes the forecasts of waypoints that are gone. */
  async tidy(waypointIds: ReadonlySet<string>): Promise<number> {
    try {
      return await this.forecasts.removeAllBut(waypointIds);
    } catch (e) {
      console.warn('old forecasts could not be removed:', e);
      return 0;
    }
  }
}
