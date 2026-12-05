// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every sentence the track screens say that depends on the data, in one
// place, so they can be tested. The words for the recorder's state and its
// problems are in tracks/track-text.ts; these are the screens' own.

import type { RecorderProblem } from '../../platform/tracks';
import type { Track } from '../../tracks/track';
import type { TrackStats } from '../../tracks/track-stats';
import { durationText, problemText } from '../../tracks/track-text';
import { formatDistance } from '../format';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A track's length: feet up to half a mile, then miles, with meters or kilometers in brackets. */
export function trackDistanceText(m: number): string {
  return formatDistance(m, { milesFrom: 2640 }).text;
}

/** The short form for the bar and the list: "1,250 ft" or "0.6 mi". */
export function trackDistanceShort(m: number): string {
  return formatDistance(m, { milesFrom: 2640 }).imperial;
}

/** The time a track was recorded, pauses left out; null for a track with no times. */
export function trackTimeText(stats: Pick<TrackStats, 'durationMs'> | null): string | null {
  return stats && stats.durationMs !== null ? durationText(stats.durationMs) : null;
}

/** "December 5, 2026, 2:10 PM", on this phone's clock. */
export function whenText(ms: number): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return 'an unknown time';
  const day = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day}, ${time}`;
}

/** When a track was made, as a sentence. */
export function recordedText(t: Pick<Track, 'origin' | 'createdAt'>, stats: Pick<TrackStats, 'startMs' | 'endMs'> | null): string {
  if (t.origin === 'import') {
    const from = stats?.startMs != null ? ` It was recorded ${whenText(stats.startMs)}.` : ' The file gave no times.';
    return `Read from a file ${whenText(Date.parse(t.createdAt))}.${from}`;
  }
  const start = stats?.startMs ?? Date.parse(t.createdAt);
  if (stats?.endMs != null && stats.startMs != null) {
    const end = new Date(stats.endMs).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const sameDay = new Date(stats.startMs).toDateString() === new Date(stats.endMs).toDateString();
    return sameDay ? `Recorded ${whenText(start)} to ${end}.` : `Recorded ${whenText(start)} to ${whenText(stats.endMs)}.`;
  }
  return `Recorded ${whenText(start)}.`;
}

/**
 * How many times a recording was cut off: runs that have no end, because the
 * app's process was ended and not because of a pause or the stop. The last
 * run of a track still being recorded is open, not cut off.
 */
export function cutOffCount(runs: readonly { endMs: number | null }[], active: boolean): number {
  return runs.filter((r, i) => r.endMs === null && !(active && i === runs.length - 1)).length;
}

/** What a track's panel says about being cut off; "" when it never was. */
export function cutOffText(count: number): string {
  if (count <= 0) return '';
  const times = count === 1 ? 'once' : `${count} times`;
  return `The phone closed the app ${times} during this recording, and recording went on afterwards. A few seconds may be missing where the line has a gap.`;
}

export function pointsText(n: number): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'point' : 'points'}`;
}

/** "8 waypoints and 2 tracks", "1 waypoint", "2 tracks". */
export function itemsText(waypoints: number, tracks: number): string {
  const parts: string[] = [];
  if (waypoints || !tracks) parts.push(count(waypoints, 'waypoint', 'waypoints'));
  if (tracks) parts.push(count(tracks, 'track', 'tracks'));
  return parts.join(' and ');
}

/** After an export of waypoints and tracks. */
export function savedFileText(waypoints: number, tracks: number, fileName: string): string {
  return `Saved ${itemsText(waypoints, tracks)} to ${fileName}.${waypoints ? ' Photos stay on this phone.' : ''}`;
}

export const STOP_QUESTION = 'Stop recording?';
export const STOP_EXPLAIN = 'The track is kept. You can name it next.';
export const START_FAILED_TEXT = 'The track could not be saved on this phone, so recording did not start. Try again.';
export const NOT_KEPT_TEXT = 'Tracks are not kept on this phone yet. You can record one now, but it is gone when the app closes.';
export const EMPTY_TEXT = 'A track is the path you walk, drawn on the map as you go, such as a fence line you walk with a buyer. Start recording, walk, then stop and name it.';
export const EXPORT_HINT = 'To save all your waypoints and tracks to one file, use Save to a file in Waypoints.';
export const NO_POINTS_TEXT = 'No points yet. The first point is kept once the GPS gives a good position.';
export const ACTIVE_NO_DELETE = 'A track cannot be deleted while it is being recorded. Stop it first.';

/**
 * Why recording did not start or go on, in words. problemText() speaks of a
 * recording that is running ("Recording goes on by itself when you switch it
 * back on"); when the recorder refused to start or to go on, nothing is
 * recording, so the user is told to switch Location on and try again.
 */
export function refusedText(problem: RecorderProblem, starting: boolean): string {
  if (problem === 'location-off') return `Location is switched off on this phone. Switch it on, then ${starting ? 'start recording' : 'tap Go on'} again.`;
  return problemText(problem);
}
