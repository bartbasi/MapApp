// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The last wind forecast fetched for each waypoint, kept on the phone (the
// brief: "A forecast fetched earlier stays viewable offline and shows its
// age"). One document a waypoint in the collection "forecasts", its id the
// waypoint's id. Read strictly: a document that does not read counts as no
// saved forecast, and the next fetch replaces it.
//
// Hours that are already past when the forecast is opened are not shown,
// but they stay in the document until the next fetch.

import type { DocumentStore } from '../platform/documents';
import { Checker } from '../util/checker';
import { MAX_HOURS, type WindHour } from './grid-forecast';
import type { WindForecast } from './nws';

export const FORECAST_COLLECTION = 'forecasts';
export const FORECAST_FORMAT = 'mapapp-forecast';
export const FORECAST_VERSION = 1;

export interface SavedForecast extends WindForecast {
  format: typeof FORECAST_FORMAT;
  version: typeof FORECAST_VERSION;
  waypointId: string;
}

const ID_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

/** Every reason a value is not a saved forecast; empty when it is one. */
export function validateForecast(v: unknown): string[] {
  const c = new Checker();
  if (!c.obj(v, 'forecast', ['format', 'version', 'waypointId', 'at', 'cell', 'fetchedAt', 'updatedAt', 'hours'])) return c.errors;
  if (v['format'] !== FORECAST_FORMAT) c.fail('forecast.format', `not ${FORECAST_FORMAT}`);
  if (v['version'] !== FORECAST_VERSION) c.fail('forecast.version', `not version ${FORECAST_VERSION}`);
  if (c.str(v['waypointId'], 'forecast.waypointId') && !ID_NAME.test(v['waypointId'])) c.fail('forecast.waypointId', 'not a document id');
  const at = v['at'];
  if (c.obj(at, 'forecast.at', ['lat', 'lng'])) {
    c.num(at['lat'], 'forecast.at.lat', (n) => n >= -90 && n <= 90, 'from -90 to 90');
    c.num(at['lng'], 'forecast.at.lng', (n) => n >= -180 && n <= 180, 'from -180 to 180');
  }
  const cell = v['cell'];
  if (c.obj(cell, 'forecast.cell', ['office', 'x', 'y'])) {
    if (c.str(cell['office'], 'forecast.cell.office') && !/^[A-Z]{3,4}$/.test(cell['office'])) c.fail('forecast.cell.office', 'not an office');
    const whole = (n: number) => Number.isInteger(n) && n >= 0 && n < 10_000;
    c.num(cell['x'], 'forecast.cell.x', whole, 'that is a whole number');
    c.num(cell['y'], 'forecast.cell.y', whole, 'that is a whole number');
  }
  c.time(v['fetchedAt'], 'forecast.fetchedAt');
  if (v['updatedAt'] !== null) c.time(v['updatedAt'], 'forecast.updatedAt');
  const hours = v['hours'];
  if (c.arr(hours, 'forecast.hours')) {
    if (hours.length > MAX_HOURS) c.fail('forecast.hours', `more than ${MAX_HOURS}`);
    let prev = -1;
    hours.slice(0, MAX_HOURS).forEach((h, i) => {
      const p = `forecast.hours[${i}]`;
      if (!c.obj(h, p, ['timeMs', 'dirDeg', 'speedKmh', 'gustKmh'])) return;
      if (c.num(h['timeMs'], `${p}.timeMs`, (n) => Number.isInteger(n) && n > prev, 'that is a whole number after the hour before')) prev = h['timeMs'] as number;
      if (h['dirDeg'] !== null) c.num(h['dirDeg'], `${p}.dirDeg`, (n) => n >= 0 && n < 360, 'from 0 up to 360, or null');
      if (h['speedKmh'] !== null) c.num(h['speedKmh'], `${p}.speedKmh`, (n) => n >= 0, 'that is 0 or more, or null');
      if (h['gustKmh'] !== null) c.num(h['gustKmh'], `${p}.gustKmh`, (n) => n >= 0, 'that is 0 or more, or null');
    });
  }
  return c.errors;
}

export function toSaved(waypointId: string, f: WindForecast): SavedForecast {
  return { format: FORECAST_FORMAT, version: FORECAST_VERSION, waypointId, at: f.at, cell: f.cell, fetchedAt: f.fetchedAt, updatedAt: f.updatedAt, hours: f.hours };
}

/** The hours of a forecast that are not yet over at a time: from the hour that holds it on. */
export function hoursFrom(hours: readonly WindHour[], nowMs: number): WindHour[] {
  const firstHour = Math.floor(nowMs / 3_600_000) * 3_600_000;
  return hours.filter((h) => h.timeMs >= firstHour);
}

/** How old a forecast is, in milliseconds, never below zero (a clock set back does not make it young). */
export function forecastAgeMs(f: Pick<WindForecast, 'fetchedAt'>, nowMs: number): number {
  return Math.max(0, nowMs - Date.parse(f.fetchedAt));
}

export class ForecastStore {
  constructor(private readonly store: DocumentStore) {}

  /** True when saved forecasts outlast the app closing. */
  get keeps(): boolean {
    return this.store.keeps;
  }

  /** The saved forecast of a waypoint; null when there is none or it does not read. */
  async load(waypointId: string): Promise<SavedForecast | null> {
    const text = await this.store.get(FORECAST_COLLECTION, waypointId);
    if (text === null) return null;
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      return null;
    }
    if (validateForecast(value).length > 0) return null;
    const f = value as SavedForecast;
    return f.waypointId === waypointId ? f : null;
  }

  async save(waypointId: string, f: WindForecast): Promise<SavedForecast> {
    const saved = toSaved(waypointId, f);
    await this.store.put(FORECAST_COLLECTION, waypointId, JSON.stringify(saved));
    return saved;
  }

  async remove(waypointId: string): Promise<void> {
    await this.store.delete(FORECAST_COLLECTION, waypointId);
  }

  /** Removes the saved forecast of every waypoint that is no longer there. Gives how many went. */
  async removeAllBut(waypointIds: ReadonlySet<string>): Promise<number> {
    let removed = 0;
    for (const doc of await this.store.list(FORECAST_COLLECTION)) {
      if (waypointIds.has(doc.id)) continue;
      await this.store.delete(FORECAST_COLLECTION, doc.id);
      removed++;
    }
    return removed;
  }
}
