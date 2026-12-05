// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The words of the Wind section in a waypoint's panel that are not about one
// hour of wind (those are in wind/wind-text.ts). One place, so the same thing
// is always said the same way.

import type { WaypointType } from '../../waypoints/waypoint';
import { ageText } from '../../wind/wind-text';

export const WIND_TITLE = 'Wind';
export const GET_FORECAST = 'Get the wind forecast';
export const GET_AGAIN = 'Get it again';
export const GETTING = 'Getting the forecast';

/** Said where no forecast has been fetched for the waypoint yet. */
export const NO_FORECAST_TEXT = 'See the wind here now and hour by hour for the week ahead, from the National Weather Service. The app asks for it only when you tap the button.';

/** The question the first time the user asks for a forecast; WIND_PRIVACY_NOTE goes under it. */
export const NOTE_QUESTION = 'Before the first forecast';
export const NOTE_YES = 'Get the forecast';
export const NOTE_NO = 'Not now';

/** Said near the top when a forecast is older than STALE_AFTER_MS. */
export function staleText(ageMs: number): string {
  return `This forecast was fetched ${ageText(ageMs)}. The wind may have changed since. Get it again for the latest forecast.`;
}

export const ALL_OVER_TEXT = 'Every hour in this forecast is over. Get a new forecast to see the wind ahead.';

export const MOVED_TEXT = 'This forecast was fetched for where the waypoint was before it was moved. Get a new forecast for where it is now.';

export const KEEP_PROBLEM_TEXT = 'This forecast could not be kept on this phone. It shows until the app closes.';

export const GOOD_WINDS_TITLE = 'Good winds for this spot';

/** Said once, beside the compass and the invitation to use it. */
export const WIND_NAMING_TEXT = 'A wind is named for where it comes from: a north wind blows from the north toward the south.';
export const STAND_RULE_TEXT = 'For a stand, a good wind carries your scent away from where the deer come from.';

/** The invitation on a tree stand with no direction marked. */
export const STAND_INVITE_TEXT = 'Mark the wind directions that suit this stand. Then each hour of the forecast is marked good or poor.';

export const MARK_BUTTON = 'Mark good winds';
export const CHANGE_MARKS_BUTTON = 'Change the good winds';
export const SAVE_MARKS = 'Save';
export const CANCEL_MARKS = 'Cancel';
export const CLEAR_MARKS = 'Clear all';
export const COMPASS_HELP = 'Tap a point to mark it as a good wind. Tap it again to take the mark off.';
export const MARKS_PROBLEM_TEXT = 'The good winds could not be saved on this phone. Try Save again.';

/** Whether the panel invites the user to mark directions: a tree stand with none marked. */
export function invitesMarks(type: WaypointType, marked: number): boolean {
  return type === 'tree-stand' && marked === 0;
}

export function moreHoursText(n: number): string {
  return n === 1 ? 'Show the last hour' : `Show the other ${n} hours`;
}

export const FEWER_HOURS = 'Show fewer hours';

/** "Now, 3 PM". */
export function nowLabel(time: string): string {
  return `Now, ${time}`;
}

/** What an arrow says to a screen reader. */
export function arrowLabel(from: string, toWords: string): string {
  return from ? `${from}, blowing toward the ${toWords}` : 'Direction not known';
}
