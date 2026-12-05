// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Getting the wind forecast for a place from the National Weather Service
// (api.weather.gov, D13). Two requests:
//
//   1. /points/{lat},{lng}                which forecast grid cell the place is in
//   2. /gridpoints/{office}/{x},{y}       the forecast grid for that cell
//
// WHAT LEAVES THE PHONE (D21). The place, rounded to two decimals of a
// degree (about 1 km: the grid is 2.5 km, so nothing is lost), and the
// phone's network address. Nothing else: no name, no account, no waypoint
// name, no exact position.
//
// The second address is built here from the office and cell numbers of the
// first answer, each checked. A link in an answer is never followed, so no
// answer can send the phone to another host.
//
// The platform makes the request (platform/weather.ts): on Android through
// the shell, so that it carries the app's name as the service asks.

import { readGridWind, type WindHour } from './grid-forecast';

export const NWS_ORIGIN = 'https://api.weather.gov';

/** What an HTTP GET gave: the status and the body read as JSON (null when it was not JSON). */
export interface WeatherAnswer {
  status: number;
  body: unknown;
}

/** Makes one GET request for JSON. Rejects when there is no connection or no answer. */
export type WeatherGet = (url: string) => Promise<WeatherAnswer>;

export interface GridCell {
  /** The forecast office, three or four capital letters: "ILX". */
  office: string;
  x: number;
  y: number;
}

export interface WindForecast {
  /** The place asked about, as sent: rounded to two decimals. */
  at: { lat: number; lng: number };
  cell: GridCell;
  /** When the phone got it, ISO 8601. */
  fetchedAt: string;
  /** When the service last updated the grid; null when it did not say. */
  updatedAt: string | null;
  hours: WindHour[];
}

/**
 * Why there is no forecast: no connection or no answer; the place is not
 * covered (outside the United States); the service answered with an error
 * (it does at times, and a later try works); the answer did not read.
 */
export type WindFailure = 'no-connection' | 'not-covered' | 'service' | 'unreadable';

export type WindResult = { ok: true; forecast: WindForecast } | { ok: false; reason: WindFailure; detail: string };

/** A coordinate as it is sent: two decimals, about 1 km. */
export function roundForRequest(v: number): number {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r;
}

export function pointsUrl(lat: number, lng: number): string {
  return `${NWS_ORIGIN}/points/${roundForRequest(lat).toFixed(2)},${roundForRequest(lng).toFixed(2)}`;
}

export function gridUrl(cell: GridCell): string {
  return `${NWS_ORIGIN}/gridpoints/${cell.office}/${cell.x},${cell.y}`;
}

/** The grid cell out of a /points answer; null when it does not read. */
export function readCell(body: unknown): GridCell | null {
  const props = typeof body === 'object' && body !== null ? (body as { properties?: unknown }).properties : undefined;
  if (typeof props !== 'object' || props === null) return null;
  const { gridId, gridX, gridY } = props as { gridId?: unknown; gridX?: unknown; gridY?: unknown };
  if (typeof gridId !== 'string' || !/^[A-Z]{3,4}$/.test(gridId)) return null;
  const whole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 10_000;
  if (!whole(gridX) || !whole(gridY)) return null;
  return { office: gridId, x: gridX, y: gridY };
}

async function ask(get: WeatherGet, url: string): Promise<{ ok: true; answer: WeatherAnswer } | { ok: false; reason: WindFailure; detail: string }> {
  let answer: WeatherAnswer;
  try {
    answer = await get(url);
  } catch (e) {
    return { ok: false, reason: 'no-connection', detail: (e as Error)?.message ?? String(e) };
  }
  if (answer.status === 404) return { ok: false, reason: 'not-covered', detail: 'status 404' };
  if (answer.status < 200 || answer.status >= 300) return { ok: false, reason: 'service', detail: `status ${answer.status}` };
  return { ok: true, answer };
}

/**
 * The wind forecast for a place, from now on.
 *
 * @param cell the grid cell from an earlier forecast for the same place, to skip the first request; it is asked for again if the grid then answers 404
 */
export async function fetchWind(get: WeatherGet, at: { lat: number; lng: number }, now: Date, cell?: GridCell | null): Promise<WindResult> {
  const sent = { lat: roundForRequest(at.lat), lng: roundForRequest(at.lng) };
  if (!(Math.abs(sent.lat) <= 90 && Math.abs(sent.lng) <= 180)) return { ok: false, reason: 'not-covered', detail: 'not a place' };

  let useCell = cell ?? null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const fromSaved = useCell !== null;
    if (!useCell) {
      const points = await ask(get, pointsUrl(sent.lat, sent.lng));
      if (!points.ok) return points;
      useCell = readCell(points.answer.body);
      if (!useCell) return { ok: false, reason: 'unreadable', detail: 'the answer names no grid cell' };
    }
    const grid = await ask(get, gridUrl(useCell));
    if (!grid.ok) {
      // A cell kept from an earlier forecast may have been moved by the service: ask where the place is now, once.
      if (fromSaved && grid.reason === 'not-covered') {
        useCell = null;
        continue;
      }
      return grid.reason === 'not-covered' ? { ok: false, reason: 'service', detail: 'the grid cell was not found' } : grid;
    }
    const read = readGridWind(grid.answer.body, now.getTime());
    if (!read.ok) return { ok: false, reason: 'unreadable', detail: read.error };
    if (read.hours.length === 0) return { ok: false, reason: 'unreadable', detail: 'the forecast holds no hour from now on' };
    return { ok: true, forecast: { at: sent, cell: useCell, fetchedAt: now.toISOString(), updatedAt: read.updatedAt, hours: read.hours } };
  }
  return { ok: false, reason: 'service', detail: 'the grid cell was not found' };
}
