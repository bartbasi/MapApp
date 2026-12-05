// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The one kind of request the wind forecast makes (wind/nws.ts, D13): a GET
// for JSON from the National Weather Service, and from nowhere else.
//
// - Android: through the shell's "Weather" plugin (android-weather.ts), so
//   the request carries the app's name, as the service asks, and no cookie.
//   The WebView cannot set that header itself.
// - A desktop browser: an ordinary fetch.
//
// Both refuse any address that is not on the service's host, so a mistake
// elsewhere in the app can never turn this into a general way out.

import { NWS_ORIGIN, type WeatherAnswer, type WeatherGet } from '../wind/nws';

/** Throws unless the address is an https address on the weather service's host with a plain path. */
export function checkWeatherUrl(url: string): void {
  if (typeof url !== 'string' || !url.startsWith(`${NWS_ORIGIN}/`)) throw new Error('not a weather service address');
  if (!/^\/(points|gridpoints)\/[A-Za-z0-9.,/-]{1,80}$/.test(url.slice(NWS_ORIGIN.length)) || url.includes('..')) throw new Error('not a weather service address');
}

/** What the browser getter needs: the page's fetch. */
export type FetchLike = (url: string, init: { headers: Record<string, string>; credentials: 'omit'; cache: 'no-store'; redirect: 'error'; signal?: AbortSignal }) => Promise<{ status: number; text(): Promise<string> }>;

/** The largest answer read. A forecast grid is about 100 KB. */
export const MAX_WEATHER_BYTES = 4 * 1024 * 1024;

/** An answer's text as JSON; null when it is not JSON or is too long. */
export function readJsonBody(text: string): unknown {
  if (text.length > MAX_WEATHER_BYTES) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** A getter over the page's own fetch, for a browser. No cookies, no cache, no redirects, 20 seconds at most. */
export function browserWeatherGet(fetchImpl: FetchLike, timeoutMs = 20_000): WeatherGet {
  return async (url: string): Promise<WeatherAnswer> => {
    checkWeatherUrl(url);
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, { headers: { Accept: 'application/geo+json' }, credentials: 'omit', cache: 'no-store', redirect: 'error', signal: abort.signal });
      return { status: res.status, body: readJsonBody(await res.text()) };
    } finally {
      clearTimeout(timer);
    }
  };
}
