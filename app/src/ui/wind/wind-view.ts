// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the Wind section of a waypoint's panel shows of a saved forecast, as
// plain data: the wind now, the hours after it grouped by day, how old the
// forecast is, and whether it still fits the waypoint. The section
// (WindSection.svelte) only draws this.
//
// - "Now" is the first hour of the forecast that is not over.
// - The hours after it are rated for the marked directions (wind/rating.ts).
//   With none marked, the rows carry no rating column at all.
// - A forecast is "for another spot" when the waypoint has been moved more
//   than about 1 km from where the forecast was asked for: the place it would
//   send now (rounded as nws.ts rounds it) differs, and the waypoint is more
//   than MOVED_AFTER_M from the place that was sent. The grid is 2.5 km, so a
//   smaller move changes nothing worth a new request.

import { distanceM } from '../../position/geo';
import { pointOf, pointWords, tidySectors, type Sector } from '../../wind/compass';
import type { WindHour } from '../../wind/grid-forecast';
import { roundForRequest } from '../../wind/nws';
import { rateHour, type WindRating } from '../../wind/rating';
import { forecastAgeMs, hoursFrom } from '../../wind/saved-forecast';
import { RATING_LABEL, STALE_AFTER_MS, gustText, hourLabel, hourRows, sourceLine, speedText, type HourRow } from '../../wind/wind-text';

/** How many hours after "now" show before the user asks for the rest. */
export const FIRST_HOURS = 48;

/** A waypoint moved further than this from the forecast's place gets a new forecast offered. */
export const MOVED_AFTER_M = 1000;

/** True when the waypoint now stands more than about 1 km from the place its forecast was fetched for. */
export function forecastPlaceMoved(sent: { lat: number; lng: number }, now: { lat: number; lng: number }): boolean {
  if (roundForRequest(now.lat) === sent.lat && roundForRequest(now.lng) === sent.lng) return false;
  return distanceM(sent.lng, sent.lat, now.lng, now.lat) > MOVED_AFTER_M;
}

/** The sectors with one switched on or off, kept tidy (each once, in order). */
export function toggleSector(sectors: readonly Sector[], s: Sector): Sector[] {
  return sectors.includes(s) ? tidySectors(sectors.filter((x) => x !== s)) : tidySectors([...sectors, s]);
}

/** The direction the wind blows TO, for an arrow: the opposite of where it comes from. Null when not known. */
export function arrowDeg(dirDeg: number | null): number | null {
  return dirDeg === null ? null : (dirDeg + 180) % 360;
}

export interface NowWind {
  timeMs: number;
  /** "3 PM". */
  time: string;
  /** Letters for where it blows from, "NW"; "" when not known. */
  point: string;
  /** "From the north-west"; "" when not known. */
  from: string;
  /** Where the arrow points: where the wind blows to. */
  toDeg: number | null;
  /** Where it blows to, in words: "south-east"; "" when not known. */
  toWords: string;
  /** "12 mph", "Calm", or "". */
  speed: string;
  /** "gusts 24 mph" or "". */
  gust: string;
  rating: WindRating;
  ratingLabel: string;
  light: boolean;
}

export interface DayGroup {
  day: string;
  rows: HourRow[];
}

export interface ForecastView {
  ageMs: number;
  /** Older than STALE_AFTER_MS. */
  stale: boolean;
  /** "National Weather Service forecast, fetched 3 hours ago." */
  source: string;
  /** Every hour of the forecast is over. */
  allOver: boolean;
  /** The waypoint has been moved since, by more than about 1 km. */
  moved: boolean;
  /** At least one direction is marked, so the hours carry a rating. */
  rated: boolean;
  now: NowWind | null;
  /** Every hour after "now", rated. */
  rows: HourRow[];
}

/** Where a row's arrow points; null (a dash) when the hour is calm or has no direction, as its sentence names none. */
export function rowArrowDeg(row: Pick<HourRow, 'sector' | 'dirDeg' | 'wind'>): number | null {
  return row.sector === null || row.wind === 'Calm' ? null : arrowDeg(row.dirDeg);
}

function nowWind(h: WindHour, good: readonly Sector[]): NowWind {
  const r = rateHour(good, h.dirDeg, h.speedKmh);
  const speed = speedText(h.speedKmh);
  // A calm hour names no direction, as its row does not.
  const sector = speed === 'Calm' ? null : r.sector;
  return {
    timeMs: h.timeMs,
    time: hourLabel(h.timeMs),
    point: sector === null ? '' : pointOf(sector),
    from: sector === null ? '' : `From the ${pointWords(sector)}`,
    toDeg: sector === null ? null : arrowDeg(h.dirDeg),
    toWords: sector === null ? '' : pointWords((sector + 8) % 16),
    speed,
    gust: gustText(h.speedKmh, h.gustKmh),
    rating: r.rating,
    ratingLabel: RATING_LABEL[r.rating],
    light: r.light,
  };
}

/** What the section shows of a saved forecast for a waypoint at a place, with its marked directions, at a time. */
export function forecastView(f: { at: { lat: number; lng: number }; fetchedAt: string; hours: readonly WindHour[] }, at: { lat: number; lng: number }, good: readonly Sector[], nowMs: number): ForecastView {
  const ageMs = forecastAgeMs(f, nowMs);
  const left = hoursFrom(f.hours, nowMs);
  const first = left[0];
  return {
    ageMs,
    stale: ageMs > STALE_AFTER_MS,
    source: sourceLine(ageMs),
    allOver: left.length === 0,
    moved: forecastPlaceMoved(f.at, at),
    rated: good.length > 0,
    now: first ? nowWind(first, good) : null,
    rows: hourRows(left.slice(1), good, nowMs),
  };
}

/** Rows as days: a new group at each row that names its day. */
export function groupByDay(rows: readonly HourRow[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const r of rows) {
    const last = groups[groups.length - 1];
    if (r.day || !last) groups.push({ day: r.day, rows: [r] });
    else last.rows.push(r);
  }
  return groups;
}
