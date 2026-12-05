// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The words and figures the wind screens show. Kept apart from the screens
// so they are tested, and so the same thing is always said the same way.
//
// Speeds are shown in miles an hour, whole numbers: the forecast is not
// better than that. A wind is always named for where it blows from.

import { pointOf, pointWords, sectorRuns, type Sector } from './compass';
import type { WindHour } from './grid-forecast';
import type { WindFailure } from './nws';
import { rateHour, type WindRating } from './rating';

const KMH_PER_MPH = 1.609344;

/** Kilometers an hour as whole miles an hour. */
export function mph(kmh: number): number {
  return Math.round(kmh / KMH_PER_MPH);
}

/** "12 mph", "Calm" for under 1 mph, "" when not known. */
export function speedText(kmh: number | null): string {
  if (kmh === null) return '';
  const v = mph(kmh);
  return v < 1 ? 'Calm' : `${v} mph`;
}

/** "gusts 24 mph" when the gust is worth saying (at least 5 mph over the wind), else "". */
export function gustText(speedKmh: number | null, gustKmh: number | null): string {
  if (gustKmh === null) return '';
  const g = mph(gustKmh);
  const s = speedKmh === null ? 0 : mph(speedKmh);
  return g >= s + 5 ? `gusts ${g} mph` : '';
}

/** Where the wind blows from, as letters with the degrees: "NNW (340°)"; "" when not known. */
export function directionText(dirDeg: number | null, sector: Sector | null): string {
  if (dirDeg === null || sector === null) return '';
  return `${pointOf(sector)} (${Math.round(dirDeg) % 360}°)`;
}

/** One line for an hour's wind: "From the north-north-west, 12 mph, gusts 24 mph". */
export function windSentence(hour: Pick<WindHour, 'dirDeg' | 'speedKmh' | 'gustKmh'>, sector: Sector | null): string {
  const speed = speedText(hour.speedKmh);
  if (speed === 'Calm') return 'Calm';
  const parts: string[] = [];
  if (sector !== null) parts.push(`From the ${pointWords(sector)}`);
  if (speed) parts.push(speed);
  const gust = gustText(hour.speedKmh, hour.gustKmh);
  if (gust) parts.push(gust);
  return parts.length > 0 ? parts.join(', ') : 'No wind in the forecast for this hour';
}

export const RATING_LABEL: Record<WindRating, string> = {
  good: 'Good',
  poor: 'Poor',
  unknown: 'Not rated',
};

/** What is said beside a rating when the wind is light. */
export const LIGHT_WIND_NOTE = 'Light wind. It may wander.';

/** The marked directions in words: "North-west to north-north-east", "North, and south to south-west", "None marked yet". */
export function goodWindsText(good: readonly Sector[]): string {
  const runs = sectorRuns(good);
  if (runs.length === 0) return 'None marked yet';
  if (runs.length === 1 && runs[0]![0] === 0 && runs[0]![1] === 15) return 'Any direction';
  const said = runs.map(([a, b]) => (a === b ? pointWords(a) : `${pointWords(a)} to ${pointWords(b)}`));
  const text = said.length === 1 ? said[0]! : `${said.slice(0, -1).join(', ')}, and ${said[said.length - 1]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface HourRow {
  timeMs: number;
  /** "3 PM" in the phone's time zone. */
  time: string;
  /** "Today", "Tomorrow", or "Mon, Dec 7"; set on the first row of each day, else "". */
  day: string;
  wind: string;
  rating: WindRating;
  ratingLabel: string;
  light: boolean;
  sector: Sector | null;
  dirDeg: number | null;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** A day as the rows name it, from the phone's own calendar. */
export function dayLabel(timeMs: number, nowMs: number): string {
  const d = new Date(timeMs);
  const today = new Date(nowMs);
  if (dayKey(d) === dayKey(today)) return 'Today';
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (dayKey(d) === dayKey(tomorrow)) return 'Tomorrow';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** An hour as the rows name it: "3 PM". */
export function hourLabel(timeMs: number): string {
  return new Date(timeMs).toLocaleTimeString('en-US', { hour: 'numeric' });
}

/** The forecast as rows to show, each rated for the stand's marked directions (none marked: every row "Not rated"). */
export function hourRows(hours: readonly WindHour[], good: readonly Sector[], nowMs: number): HourRow[] {
  let lastDay = '';
  return hours.map((h) => {
    const rated = rateHour(good, h.dirDeg, h.speedKmh);
    const day = dayLabel(h.timeMs, nowMs);
    const row: HourRow = {
      timeMs: h.timeMs,
      time: hourLabel(h.timeMs),
      day: day === lastDay ? '' : day,
      wind: windSentence(h, rated.sector),
      rating: rated.rating,
      ratingLabel: RATING_LABEL[rated.rating],
      light: rated.light,
      sector: rated.sector,
      dirDeg: h.dirDeg,
    };
    lastDay = day;
    return row;
  });
}

/** How long ago a forecast was fetched: "just now", "25 minutes ago", "3 hours ago", "2 days ago". */
export function ageText(ageMs: number): string {
  const minutes = Math.floor(Math.max(0, ageMs) / 60_000);
  if (minutes < 2) return 'just now';
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

/** A forecast older than this is said to be old where it is shown. The service renews its grid about hourly. */
export const STALE_AFTER_MS = 3 * 3_600_000;

/** The line under a forecast: where it is from and how old it is. */
export function sourceLine(ageMs: number): string {
  return `National Weather Service forecast, fetched ${ageText(ageMs)}.`;
}

/** Why there is no new forecast, for the user, with what to do. `hasSaved`: an earlier forecast is still shown. */
export function failureText(reason: WindFailure, hasSaved: boolean): string {
  const kept = hasSaved ? ' The forecast below is the last one fetched.' : '';
  switch (reason) {
    case 'no-connection':
      return `No connection, so the forecast could not be fetched.${kept}`;
    case 'not-covered':
      return 'The National Weather Service has no forecast for this place. It covers the United States only.';
    case 'service':
      return `The National Weather Service did not answer properly. This happens at times. Try again in a few minutes.${kept}`;
    case 'unreadable':
      return `The forecast came in a form this app could not read.${kept}`;
  }
}

/** What the wind request sends, said where the user first asks for wind (D21). */
export const WIND_PRIVACY_NOTE =
  "To get a forecast, this app sends the waypoint's place to the National Weather Service, rounded to about half a mile. Like any website, the service also sees the phone's network address. Nothing else about you is sent.";
