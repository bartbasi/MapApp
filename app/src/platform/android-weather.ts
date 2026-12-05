// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The weather request on Android (weather.ts, D13): the native "Weather"
// plugin (android/.../weather/WeatherPlugin.java) makes the GET, with the
// app's name in it and no cookie, and gives back the status and the text.
// The address is checked here and again on the native side.

import type { WeatherAnswer, WeatherGet } from '../wind/nws';
import { checkWeatherUrl, readJsonBody } from './weather';

/** The "Weather" native plugin, as the web app calls it. */
export interface WeatherPlugin {
  get(o: { url: string }): Promise<{ status?: unknown; text?: unknown }>;
}

export function nativeWeatherGet(plugin: WeatherPlugin): WeatherGet {
  return async (url: string): Promise<WeatherAnswer> => {
    checkWeatherUrl(url);
    let r: { status?: unknown; text?: unknown };
    try {
      r = await plugin.get({ url });
    } catch (e) {
      if (e instanceof Error) throw e;
      const m = typeof e === 'object' && e !== null ? (e as { message?: unknown }).message : undefined;
      throw new Error(typeof m === 'string' ? m : String(e));
    }
    if (typeof r?.status !== 'number' || !Number.isInteger(r.status)) throw new Error('the weather request gave no status');
    return { status: r.status, body: typeof r.text === 'string' ? readJsonBody(r.text) : null };
  };
}
