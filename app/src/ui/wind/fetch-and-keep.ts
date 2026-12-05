// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// One tap on "Get the wind forecast": fetch it for the waypoint's place
// (wind/nws.ts) and keep it on the phone for that waypoint
// (wind/saved-forecast.ts).
//
// - The grid cell of the earlier forecast is reused when it was fetched for
//   the same rounded place, which saves the first of the two requests.
// - The forecast is kept for the waypoint even when its panel was left while
//   the request ran. It is not kept when the waypoint was deleted meanwhile.
// - When the phone cannot store it, it is still given back to be shown, with
//   `kept: false`.

import type { WeatherGet } from '../../wind/nws';
import { fetchWind, roundForRequest, type WindFailure } from '../../wind/nws';
import { toSaved, type ForecastStore, type SavedForecast } from '../../wind/saved-forecast';

export type KeepResult = { ok: true; saved: SavedForecast; kept: boolean } | { ok: false; reason: WindFailure; detail: string } | { ok: false; reason: 'gone'; detail: string };

export interface KeepRequest {
  waypointId: string;
  at: { lat: number; lng: number };
  now: Date;
  /** The forecast saved for the waypoint before, if any. */
  earlier: SavedForecast | null;
  /** True while the waypoint still exists, asked once the answer is in. */
  stillThere: () => boolean;
}

/** The grid cell of an earlier forecast, when it was fetched for the place that would be sent now. */
export function reusableCell(earlier: SavedForecast | null, at: { lat: number; lng: number }): SavedForecast['cell'] | null {
  if (!earlier) return null;
  return earlier.at.lat === roundForRequest(at.lat) && earlier.at.lng === roundForRequest(at.lng) ? earlier.cell : null;
}

export async function fetchAndKeep(get: WeatherGet, forecasts: ForecastStore, req: KeepRequest): Promise<KeepResult> {
  const got = await fetchWind(get, req.at, req.now, reusableCell(req.earlier, req.at));
  if (!got.ok) return got;
  if (!req.stillThere()) return { ok: false, reason: 'gone', detail: 'the waypoint was deleted while the forecast was fetched' };
  try {
    return { ok: true, saved: await forecasts.save(req.waypointId, got.forecast), kept: true };
  } catch (e) {
    console.warn('the forecast could not be kept:', e);
    return { ok: true, saved: toSaved(req.waypointId, got.forecast), kept: false };
  }
}
