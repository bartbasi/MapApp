// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { gridUrl, pointsUrl } from '../wind/nws';
import { nativeWeatherGet } from './android-weather';
import { browserWeatherGet, checkWeatherUrl, MAX_WEATHER_BYTES, readJsonBody, type FetchLike } from './weather';

const POINTS = 'https://api.weather.gov/points/40.12,-88.24';

describe('the weather request', () => {
  it('takes only the two kinds of address the forecast uses', () => {
    expect(() => checkWeatherUrl(POINTS)).not.toThrow();
    expect(() => checkWeatherUrl(pointsUrl(-33.5, 151.25))).not.toThrow();
    expect(() => checkWeatherUrl(gridUrl({ office: 'ILX', x: 96, y: 72 }))).not.toThrow();
    for (const bad of [
      '',
      'http://api.weather.gov/points/40.12,-88.24',
      'https://api.weather.gov.evil.example/points/1,2',
      'https://api.weather.gov@evil.example/points/1,2',
      'https://evil.example/points/40.12,-88.24',
      'https://api.weather.gov/alerts/active',
      'https://api.weather.gov/points/../alerts',
      'https://api.weather.gov/points/40.12,-88.24?x=1',
      'https://api.weather.gov/points/40.12,-88.24#x',
      'https://api.weather.gov/points/',
      `https://api.weather.gov/points/${'1'.repeat(90)}`,
      'https://api.weather.gov/points/40.12,-88.24 ',
      // A place that was not rounded to two decimals is never sent.
      'https://api.weather.gov/points/40.116498,-88.243401',
      'https://api.weather.gov/points/40.1,-88.2',
      'https://api.weather.gov/points/40.12,-88.24/forecast',
      'https://api.weather.gov/gridpoints/ILX/96,72/forecast',
      'https://api.weather.gov/gridpoints/ilx/96,72',
      'https://api.weather.gov/gridpoints/ILX/96',
    ]) {
      expect(() => checkWeatherUrl(bad), bad).toThrow(/not a weather service address/);
    }
  });

  it('reads a body as JSON, or as nothing', () => {
    expect(readJsonBody('{"a":1}')).toEqual({ a: 1 });
    expect(readJsonBody('<html>')).toBeNull();
    expect(readJsonBody('')).toBeNull();
    expect(readJsonBody(`"${'x'.repeat(MAX_WEATHER_BYTES)}"`)).toBeNull();
  });

  it('in a browser: one fetch with no cookies, no cache and no redirects', async () => {
    const calls: Array<[string, Record<string, unknown>]> = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push([url, init]);
      return { status: 200, text: async () => '{"properties":{}}' };
    };
    const get = browserWeatherGet(fetchImpl);
    expect(await get(POINTS)).toEqual({ status: 200, body: { properties: {} } });
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toBe(POINTS);
    expect(calls[0]![1]).toMatchObject({ headers: { Accept: 'application/geo+json' }, credentials: 'omit', cache: 'no-store', redirect: 'error' });
    await expect(get('https://evil.example/points/1,2')).rejects.toThrow(/not a weather service address/);
    expect(calls).toHaveLength(1);
  });

  it('in a browser: gives a failed status with whatever body came, and passes a failure on', async () => {
    const down = browserWeatherGet(async () => ({ status: 503, text: async () => 'Service Unavailable' }));
    expect(await down(POINTS)).toEqual({ status: 503, body: null });
    const offline = browserWeatherGet(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(offline(POINTS)).rejects.toThrow('Failed to fetch');
  });

  it('in a browser: gives up after its time limit', async () => {
    const hang: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });
    await expect(browserWeatherGet(hang, 20)(POINTS)).rejects.toThrow('aborted');
  });

  it('on Android: checks the address first, then passes the answer on', async () => {
    const asked: string[] = [];
    const get = nativeWeatherGet({
      get: async ({ url }) => {
        asked.push(url);
        return { status: 200, text: '{"ok":true}' };
      },
    });
    expect(await get(POINTS)).toEqual({ status: 200, body: { ok: true } });
    await expect(get('https://evil.example/points/1,2')).rejects.toThrow(/not a weather service address/);
    expect(asked).toEqual([POINTS]);
  });

  it('on Android: a rejection becomes an Error, and an answer with no status is a failure', async () => {
    const refused = nativeWeatherGet({
      get: async () => {
        throw { message: 'no connection', code: 'network' };
      },
    });
    await expect(refused(POINTS)).rejects.toThrow('no connection');
    await expect(nativeWeatherGet({ get: async () => ({ text: '{}' }) })(POINTS)).rejects.toThrow(/no status/);
    expect(await nativeWeatherGet({ get: async () => ({ status: 404 }) })(POINTS)).toEqual({ status: 404, body: null });
  });
});
