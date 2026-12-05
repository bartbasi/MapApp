// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Whether an hour's wind suits a stand (the brief: "the hunter marks which
// wind directions are good, and the app marks each forecast hour as good or
// poor for that stand").
//
// THE RULE
//
// - The hunter marks any of the sixteen compass points as good for the
//   stand. A wind is named for where it blows from.
// - An hour is "good" when the wind's direction falls in a marked sector,
//   and "poor" when it falls in any other.
// - An hour is "unknown" when the forecast gives no direction for it, or
//   when no direction has been marked for the stand yet. The app never
//   guesses a rating.
// - A calm hour (a wind that rounds to no miles an hour) is "unknown" too:
//   with no wind there is no direction to rate, whatever figure the
//   forecast carries for one.
// - A very light wind (under LIGHT_WIND_KMH) keeps the rating its direction
//   gives, and is flagged "light": a light wind wanders, so the direction
//   means less. The screens say so beside the rating.

import { sectorOf, type Sector } from './compass';

export type WindRating = 'good' | 'poor' | 'unknown';

/** Under about 3 miles an hour the forecast direction is a weak guide. */
export const LIGHT_WIND_KMH = 5;

/** A wind under half a mile an hour shows as calm (wind-text.ts) and is not rated. */
export const CALM_BELOW_KMH = 0.804672;

export interface RatedHour {
  rating: WindRating;
  /** There is no wind to speak of, so no rating. */
  calm: boolean;
  /** The sector the wind blows from; null when the forecast gives no direction. */
  sector: Sector | null;
  /** The wind is too light for its direction to be relied on. */
  light: boolean;
}

/**
 * Rates one hour for a stand.
 *
 * @param good the sectors the hunter marked as good
 * @param dirDeg where the wind blows from, in degrees clockwise from north; any number, it wraps
 * @param speedKmh the wind's speed; null when not known
 */
export function rateHour(good: readonly Sector[], dirDeg: number | null, speedKmh: number | null): RatedHour {
  const sector = sectorOf(dirDeg);
  const light = speedKmh !== null && Number.isFinite(speedKmh) && speedKmh < LIGHT_WIND_KMH;
  const calm = speedKmh !== null && Number.isFinite(speedKmh) && speedKmh < CALM_BELOW_KMH;
  if (calm) return { rating: 'unknown', calm, sector, light: false };
  if (sector === null || good.length === 0) return { rating: 'unknown', calm, sector, light };
  return { rating: good.includes(sector) ? 'good' : 'poor', calm, sector, light };
}
