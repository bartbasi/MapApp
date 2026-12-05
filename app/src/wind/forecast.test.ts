// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { MemoryDocumentStore } from '../platform/documents';
import { parseDuration, parseValidTime, readGridWind, type WindHour } from './grid-forecast';
import { fetchWind, gridUrl, pointsUrl, readCell, roundForRequest, type WeatherAnswer, type WeatherGet } from './nws';
import { FORECAST_COLLECTION, forecastAgeMs, ForecastStore, hoursFrom, validateForecast } from './saved-forecast';

const H = 3_600_000;
const T0 = Date.parse('2026-12-05T18:00:00Z');
const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', '+00:00');

/** A forecast grid answer in the service's shape. */
function grid(over: Record<string, unknown> = {}) {
  return {
    properties: {
      updateTime: '2026-12-05T17:41:13+00:00',
      windDirection: {
        uom: 'wmoUnit:degree_(angle)',
        values: [
          { validTime: `${iso(T0 - 2 * H)}/PT3H`, value: 330 },
          { validTime: `${iso(T0 + H)}/PT2H`, value: 350 },
          { validTime: `${iso(T0 + 3 * H)}/PT1H`, value: 360 },
          { validTime: `${iso(T0 + 4 * H)}/PT1H`, value: 10 },
        ],
      },
      windSpeed: {
        uom: 'wmoUnit:km_h-1',
        values: [
          { validTime: `${iso(T0 - 2 * H)}/PT4H`, value: 16.668 },
          { validTime: `${iso(T0 + 2 * H)}/PT3H`, value: 3.704 },
        ],
      },
      windGust: {
        uom: 'wmoUnit:km_h-1',
        values: [{ validTime: `${iso(T0)}/PT2H`, value: 33.336 }],
      },
      ...over,
    },
  };
}

describe('lengths and stretches of time in the grid', () => {
  it('reads the lengths the service writes', () => {
    expect(parseDuration('PT1H')).toBe(H);
    expect(parseDuration('PT3H')).toBe(3 * H);
    expect(parseDuration('P1D')).toBe(24 * H);
    expect(parseDuration('P1DT6H')).toBe(30 * H);
    expect(parseDuration('PT30M')).toBe(H / 2);
    expect(parseDuration('PT1H30M')).toBe(1.5 * H);
    expect(parseDuration('P7DT1H')).toBe(169 * H);
    for (const bad of ['', 'P', 'PT', '3H', 'PT0H', 'P1Y', 'PT1.5H', 'P-1D', 'PT1H ', 'P1DT']) expect(parseDuration(bad), bad).toBeNull();
  });

  it('reads a stretch as its start and end', () => {
    expect(parseValidTime('2026-12-05T18:00:00+00:00/PT3H')).toEqual({ startMs: T0, endMs: T0 + 3 * H });
    expect(parseValidTime('2026-12-05T12:00:00-06:00/PT1H')).toEqual({ startMs: T0, endMs: T0 + H });
    for (const bad of [null, 5, '', '2026-12-05T18:00:00+00:00', '2026-12-05/PT1H', 'soon/PT1H', '2026-12-05T18:00:00+00:00/soon']) expect(parseValidTime(bad)).toBeNull();
  });
});

describe('the wind out of a forecast grid', () => {
  it('spreads each stretch over its hours and joins speed, direction and gust', () => {
    const got = readGridWind(grid(), T0);
    if (!got.ok) throw new Error(got.error);
    expect(got.updatedAt).toBe('2026-12-05T17:41:13.000Z');
    expect(got.hours).toEqual<WindHour[]>([
      { timeMs: T0, dirDeg: 330, speedKmh: 16.668, gustKmh: 33.336 },
      { timeMs: T0 + H, dirDeg: 350, speedKmh: 16.668, gustKmh: 33.336 },
      { timeMs: T0 + 2 * H, dirDeg: 350, speedKmh: 3.704, gustKmh: null },
      { timeMs: T0 + 3 * H, dirDeg: 0, speedKmh: 3.704, gustKmh: null },
      { timeMs: T0 + 4 * H, dirDeg: 10, speedKmh: 3.704, gustKmh: null },
    ]);
  });

  it('starts at the hour that holds now, and leaves out hours already over', () => {
    const got = readGridWind(grid(), T0 + 1.5 * H);
    if (!got.ok) throw new Error(got.error);
    expect(got.hours.map((h) => h.timeMs)).toEqual([T0 + H, T0 + 2 * H, T0 + 3 * H, T0 + 4 * H]);
  });

  it('turns other units into kilometers an hour, and leaves out a unit it does not know', () => {
    const ms = readGridWind(grid({ windSpeed: { uom: 'wmoUnit:m_s-1', values: [{ validTime: `${iso(T0)}/PT1H`, value: 5 }] } }), T0);
    if (!ms.ok) throw new Error(ms.error);
    expect(ms.hours[0]!.speedKmh).toBe(18);
    const unknown = readGridWind(grid({ windSpeed: { uom: 'wmoUnit:furlongs_fortnight-1', values: [{ validTime: `${iso(T0)}/PT1H`, value: 5 }] } }), T0);
    if (!unknown.ok) throw new Error(unknown.error);
    expect(unknown.hours.every((h) => h.speedKmh === null)).toBe(true);
    expect(unknown.hours[0]!.dirDeg).toBe(330);
    const noDirUnit = readGridWind(grid({ windDirection: { values: [{ validTime: `${iso(T0)}/PT1H`, value: 90 }] } }), T0);
    if (!noDirUnit.ok) throw new Error(noDirUnit.error);
    expect(noDirUnit.hours.every((h) => h.dirDeg === null)).toBe(true);
  });

  it('leaves out values that are not believable, and an hour with nothing', () => {
    const got = readGridWind(
      grid({
        windDirection: {
          uom: 'wmoUnit:degree_(angle)',
          values: [
            { validTime: `${iso(T0)}/PT1H`, value: 400 },
            { validTime: `${iso(T0 + H)}/PT1H`, value: null },
            { validTime: 'nonsense', value: 90 },
            { validTime: `${iso(T0 + 2 * H)}/PT1H`, value: '90' },
            { validTime: `${iso(T0 + 3 * H)}/PT1H`, value: 45 },
            'not an object',
          ],
        },
        windSpeed: { uom: 'wmoUnit:km_h-1', values: [{ validTime: `${iso(T0 + 3 * H)}/PT1H`, value: -4 }, { validTime: `${iso(T0 + 5 * H)}/PT1H`, value: 9999 }] },
        windGust: undefined,
      }),
      T0,
    );
    if (!got.ok) throw new Error(got.error);
    expect(got.hours).toEqual([{ timeMs: T0 + 3 * H, dirDeg: 45, speedKmh: null, gustKmh: null }]);
  });

  it('gives a stretch shorter than an hour to its own hour, and caps an endless one', () => {
    const got = readGridWind(
      grid({
        windDirection: { uom: 'wmoUnit:degree_(angle)', values: [{ validTime: `${iso(T0 + 10 * 60_000)}/PT30M`, value: 200 }] },
        windSpeed: { uom: 'wmoUnit:km_h-1', values: [{ validTime: `${iso(T0)}/P400D`, value: 10 }] },
        windGust: undefined,
      }),
      T0,
    );
    if (!got.ok) throw new Error(got.error);
    expect(got.hours[0]).toEqual({ timeMs: T0, dirDeg: 200, speedKmh: 10, gustKmh: null });
    expect(got.hours).toHaveLength(24 * 8);
  });

  it('says so when the answer holds no wind', () => {
    expect(readGridWind(null, T0)).toEqual({ ok: false, error: 'the answer has no "properties"' });
    expect(readGridWind({ properties: {} }, T0).ok).toBe(false);
    expect(readGridWind(grid({ windDirection: 'x', windSpeed: [] }), T0).ok).toBe(false);
  });
});

describe('asking the weather service', () => {
  const points = { properties: { gridId: 'ILX', gridX: 96, gridY: 72, forecastGridData: 'https://evil.example/gridpoints/ILX/96,72' } };

  function service(answers: Record<string, WeatherAnswer | Error>) {
    const asked: string[] = [];
    const get: WeatherGet = async (url) => {
      asked.push(url);
      const a = answers[url];
      if (!a) return { status: 500, body: null };
      if (a instanceof Error) throw a;
      return a;
    };
    return { get, asked };
  }

  it('sends the place rounded to two decimals and nothing else', () => {
    expect(roundForRequest(40.116498)).toBe(40.12);
    expect(roundForRequest(-88.243401)).toBe(-88.24);
    expect(Object.is(roundForRequest(-0.001), 0)).toBe(true);
    expect(pointsUrl(40.116498, -88.243401)).toBe('https://api.weather.gov/points/40.12,-88.24');
    expect(pointsUrl(40.1, -88)).toBe('https://api.weather.gov/points/40.10,-88.00');
    expect(gridUrl({ office: 'ILX', x: 96, y: 72 })).toBe('https://api.weather.gov/gridpoints/ILX/96,72');
  });

  it('asks where the place is, then for that grid cell, and never follows a link in an answer', async () => {
    const { get, asked } = service({
      'https://api.weather.gov/points/40.12,-88.24': { status: 200, body: points },
      'https://api.weather.gov/gridpoints/ILX/96,72': { status: 200, body: grid() },
    });
    const got = await fetchWind(get, { lat: 40.116498, lng: -88.243401 }, new Date(T0 + 60_000));
    expect(asked).toEqual(['https://api.weather.gov/points/40.12,-88.24', 'https://api.weather.gov/gridpoints/ILX/96,72']);
    if (!got.ok) throw new Error(got.detail);
    expect(got.forecast).toMatchObject({ at: { lat: 40.12, lng: -88.24 }, cell: { office: 'ILX', x: 96, y: 72 }, fetchedAt: new Date(T0 + 60_000).toISOString(), updatedAt: '2026-12-05T17:41:13.000Z' });
    expect(got.forecast.hours).toHaveLength(5);
  });

  it('skips the first request when the cell is known, and asks again if the cell is gone', async () => {
    const known = service({ 'https://api.weather.gov/gridpoints/ILX/96,72': { status: 200, body: grid() } });
    expect((await fetchWind(known.get, { lat: 40.12, lng: -88.24 }, new Date(T0), { office: 'ILX', x: 96, y: 72 })).ok).toBe(true);
    expect(known.asked).toEqual(['https://api.weather.gov/gridpoints/ILX/96,72']);

    const moved = service({
      'https://api.weather.gov/gridpoints/ILX/1,1': { status: 404, body: null },
      'https://api.weather.gov/points/40.12,-88.24': { status: 200, body: points },
      'https://api.weather.gov/gridpoints/ILX/96,72': { status: 200, body: grid() },
    });
    const got = await fetchWind(moved.get, { lat: 40.12, lng: -88.24 }, new Date(T0), { office: 'ILX', x: 1, y: 1 });
    expect(got.ok).toBe(true);
    expect(moved.asked).toEqual(['https://api.weather.gov/gridpoints/ILX/1,1', 'https://api.weather.gov/points/40.12,-88.24', 'https://api.weather.gov/gridpoints/ILX/96,72']);
  });

  it('says why there is no forecast', async () => {
    const at = { lat: 40.12, lng: -88.24 };
    const p = 'https://api.weather.gov/points/40.12,-88.24';
    const g = 'https://api.weather.gov/gridpoints/ILX/96,72';
    const reason = async (answers: Record<string, WeatherAnswer | Error>) => {
      const got = await fetchWind(service(answers).get, at, new Date(T0));
      return got.ok ? 'ok' : got.reason;
    };
    expect(await reason({ [p]: new Error('offline') })).toBe('no-connection');
    expect(await reason({ [p]: { status: 404, body: { title: 'Data Unavailable For Requested Point' } } })).toBe('not-covered');
    expect(await reason({ [p]: { status: 503, body: null } })).toBe('service');
    expect(await reason({ [p]: { status: 200, body: { properties: { gridId: 'ilx', gridX: 1, gridY: 2 } } } })).toBe('unreadable');
    expect(await reason({ [p]: { status: 200, body: points }, [g]: new Error('timeout') })).toBe('no-connection');
    expect(await reason({ [p]: { status: 200, body: points }, [g]: { status: 500, body: null } })).toBe('service');
    expect(await reason({ [p]: { status: 200, body: points }, [g]: { status: 404, body: null } })).toBe('service');
    expect(await reason({ [p]: { status: 200, body: points }, [g]: { status: 200, body: { properties: {} } } })).toBe('unreadable');
    // A grid whose every hour is already over.
    const late = await fetchWind(service({ [p]: { status: 200, body: points }, [g]: { status: 200, body: grid() } }).get, at, new Date(T0 + 100 * H));
    expect(late.ok ? 'ok' : late.reason).toBe('unreadable');
    const nowhere = await fetchWind(service({}).get, { lat: Number.NaN, lng: 0 }, new Date(T0));
    expect(nowhere.ok ? 'ok' : nowhere.reason).toBe('not-covered');
  });

  it('takes a grid cell only when its parts are what they should be', () => {
    expect(readCell(points)).toEqual({ office: 'ILX', x: 96, y: 72 });
    for (const bad of [null, {}, { properties: null }, { properties: { gridId: 'ILX/../x', gridX: 1, gridY: 2 } }, { properties: { gridId: 'ILX', gridX: '96', gridY: 72 } }, { properties: { gridId: 'ILX', gridX: 1.5, gridY: 72 } }, { properties: { gridId: 'ILX', gridX: -1, gridY: 72 } }]) {
      expect(readCell(bad)).toBeNull();
    }
  });
});

describe('the saved forecast', () => {
  const forecast = () => {
    const got = readGridWind(grid(), T0);
    if (!got.ok) throw new Error(got.error);
    return { at: { lat: 40.12, lng: -88.24 }, cell: { office: 'ILX', x: 96, y: 72 }, fetchedAt: new Date(T0).toISOString(), updatedAt: got.updatedAt, hours: got.hours };
  };

  it('is kept by waypoint and read back the same', async () => {
    const store = new ForecastStore(new MemoryDocumentStore());
    expect(await store.load('wp-1')).toBeNull();
    const saved = await store.save('wp-1', forecast());
    expect(saved).toMatchObject({ format: 'mapapp-forecast', version: 1, waypointId: 'wp-1' });
    expect(await store.load('wp-1')).toEqual(saved);
    await store.remove('wp-1');
    expect(await store.load('wp-1')).toBeNull();
  });

  it('counts a document that does not read as no saved forecast', async () => {
    const docs = new MemoryDocumentStore();
    const store = new ForecastStore(docs);
    const saved = await store.save('wp-1', forecast());
    await docs.put(FORECAST_COLLECTION, 'wp-2', JSON.stringify(saved));
    expect(await store.load('wp-2')).toBeNull();
    await docs.put(FORECAST_COLLECTION, 'wp-3', '{"format":"other"}');
    expect(await store.load('wp-3')).toBeNull();
    for (const broken of [
      { ...saved, hours: [{ ...saved.hours[0]!, dirDeg: 360 }] },
      { ...saved, hours: [saved.hours[1], saved.hours[0]] },
      { ...saved, cell: { office: 'ilx', x: 1, y: 2 } },
      { ...saved, fetchedAt: 'this morning' },
      { ...saved, extra: true },
    ]) {
      expect(validateForecast(broken).length).toBeGreaterThan(0);
    }
    expect(validateForecast(saved)).toEqual([]);
  });

  it('forgets the forecasts of waypoints that are gone', async () => {
    const store = new ForecastStore(new MemoryDocumentStore());
    for (const id of ['a', 'b', 'c']) await store.save(id, forecast());
    expect(await store.removeAllBut(new Set(['b']))).toBe(2);
    expect(await store.load('a')).toBeNull();
    expect(await store.load('b')).not.toBeNull();
  });

  it('shows only the hours not yet over, and its age', () => {
    const f = forecast();
    expect(hoursFrom(f.hours, T0 + 2.9 * H).map((h) => h.timeMs)).toEqual([T0 + 2 * H, T0 + 3 * H, T0 + 4 * H]);
    expect(hoursFrom(f.hours, T0 + 50 * H)).toEqual([]);
    expect(forecastAgeMs(f, T0 + 3 * H)).toBe(3 * H);
    expect(forecastAgeMs(f, T0 - H)).toBe(0);
  });
});
