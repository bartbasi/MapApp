// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { MemoryDocumentStore, type DocumentStore } from '../../platform/documents';
import type { WeatherGet } from '../../wind/nws';
import { FORECAST_COLLECTION, ForecastStore, type SavedForecast } from '../../wind/saved-forecast';
import { fetchAndKeep, reusableCell } from './fetch-and-keep';

const T0 = Date.parse('2026-12-05T18:00:00Z');
const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', '+00:00');

const POINTS_BODY = { properties: { gridId: 'ILX', gridX: 61, gridY: 51 } };
const GRID_BODY = {
  properties: {
    updateTime: '2026-12-05T17:41:13+00:00',
    windDirection: { uom: 'wmoUnit:degree_(angle)', values: [{ validTime: `${iso(T0)}/PT6H`, value: 330 }] },
    windSpeed: { uom: 'wmoUnit:km_h-1', values: [{ validTime: `${iso(T0)}/PT6H`, value: 16 }] },
    windGust: { uom: 'wmoUnit:km_h-1', values: [] },
  },
};

/** A stand-in for the service that records every address asked for. */
function service(answer: (url: string) => { status: number; body: unknown } | 'offline' = (url) => ({ status: 200, body: url.includes('/points/') ? POINTS_BODY : GRID_BODY })) {
  const asked: string[] = [];
  const get: WeatherGet = async (url) => {
    asked.push(url);
    const a = answer(url);
    if (a === 'offline') throw new Error('no connection');
    return a;
  };
  return { get, asked };
}

const HERE = { lat: 39.84123, lng: -88.95456 };
const req = (over: Partial<Parameters<typeof fetchAndKeep>[2]> = {}) => ({ waypointId: 'wp1', at: HERE, now: new Date(T0 + 10 * 60_000), earlier: null, stillThere: () => true, ...over });

describe('getting a forecast and keeping it for the waypoint', () => {
  it('asks for the rounded place, then keeps the forecast under the waypoint', async () => {
    const s = service();
    const store = new MemoryDocumentStore();
    const forecasts = new ForecastStore(store);
    const got = await fetchAndKeep(s.get, forecasts, req());
    expect(s.asked).toEqual(['https://api.weather.gov/points/39.84,-88.95', 'https://api.weather.gov/gridpoints/ILX/61,51']);
    expect(got.ok && got.kept).toBe(true);
    const kept = await forecasts.load('wp1');
    expect(kept?.at).toEqual({ lat: 39.84, lng: -88.95 });
    expect(kept?.hours.length).toBe(6);
    expect(kept?.fetchedAt).toBe(new Date(T0 + 10 * 60_000).toISOString());
  });

  it('reuses the grid cell of an earlier forecast for the same place', async () => {
    const forecasts = new ForecastStore(new MemoryDocumentStore());
    const first = await fetchAndKeep(service().get, forecasts, req());
    if (!first.ok) throw new Error('no first forecast');
    const s = service();
    await fetchAndKeep(s.get, forecasts, req({ earlier: first.saved }));
    expect(s.asked).toEqual(['https://api.weather.gov/gridpoints/ILX/61,51']);
  });

  it('asks where a moved waypoint is before using any cell', async () => {
    const earlier = { at: { lat: 39.84, lng: -88.95 }, cell: { office: 'ILX', x: 61, y: 51 } } as SavedForecast;
    expect(reusableCell(earlier, HERE)).toEqual({ office: 'ILX', x: 61, y: 51 });
    expect(reusableCell(earlier, { lat: 39.9, lng: -88.95 })).toBeNull();
    expect(reusableCell(null, HERE)).toBeNull();
  });

  it('keeps nothing for a waypoint deleted while the request ran', async () => {
    const store = new MemoryDocumentStore();
    const got = await fetchAndKeep(service().get, new ForecastStore(store), req({ stillThere: () => false }));
    expect(got).toMatchObject({ ok: false, reason: 'gone' });
    expect(await store.list(FORECAST_COLLECTION)).toEqual([]);
  });

  it('gives the forecast to show when the phone cannot keep it', async () => {
    const broken: DocumentStore = { keeps: true, list: async () => [], get: async () => null, put: async () => Promise.reject(new Error('disk full')), delete: async () => undefined };
    const got = await fetchAndKeep(service().get, new ForecastStore(broken), req());
    expect(got.ok).toBe(true);
    if (got.ok) {
      expect(got.kept).toBe(false);
      expect(got.saved.waypointId).toBe('wp1');
    }
  });

  it('gives the reason when there is no forecast, and keeps the earlier one', async () => {
    const store = new MemoryDocumentStore();
    const forecasts = new ForecastStore(store);
    await fetchAndKeep(service().get, forecasts, req());
    const before = await store.get(FORECAST_COLLECTION, 'wp1');
    expect(await fetchAndKeep(service(() => 'offline').get, forecasts, req())).toMatchObject({ ok: false, reason: 'no-connection' });
    expect(await fetchAndKeep(service(() => ({ status: 503, body: null })).get, forecasts, req())).toMatchObject({ ok: false, reason: 'service' });
    expect(await fetchAndKeep(service(() => ({ status: 404, body: null })).get, forecasts, req())).toMatchObject({ ok: false, reason: 'not-covered' });
    expect(await fetchAndKeep(service(() => ({ status: 200, body: { nonsense: true } })).get, forecasts, req())).toMatchObject({ ok: false, reason: 'unreadable' });
    expect(await store.get(FORECAST_COLLECTION, 'wp1')).toBe(before);
  });
});
