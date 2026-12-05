// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What leaves the phone, and to whom (D21), for the Sources and licenses
// screen. Only the requests this build can make are listed: a platform with
// no downloads makes no download request, and one with no weather request
// asks for no forecast.
//
// Beside it, the sources that are not map archives: a live service the app
// asks while it runs. Their credits sit with the archives' credits, in the
// same form.

export interface OutgoingRequest {
  what: string;
  to: string;
  /** What the server that answers can see. */
  sees: string;
  /** When the request is made. */
  when: string;
}

export interface LiveSource {
  /** The heading, as a layer's title is the heading of an archive's sources. */
  title: string;
  name: string;
  url: string;
  license: string;
  credit: string;
  /** In place of a data date. */
  dataDate: string;
}

export const NOTHING_ELSE_TEXT = 'The app has no account, no advertising, no analytics and no crash reporting. Your waypoints, tracks, photos and sketches stay on this phone, unless you save them to a file yourself.';

export const DOWNLOADS_REQUEST: OutgoingRequest = {
  what: 'Map downloads',
  to: 'GitHub, where the map files are kept',
  sees: "The phone's network address, and which county or area is downloaded.",
  when: 'When you open Offline maps, to read the list of maps on offer, and when you size or start a download.',
};

export const WIND_REQUEST: OutgoingRequest = {
  what: 'Wind forecast',
  to: 'The National Weather Service',
  sees: "The waypoint's place, rounded to about half a mile, and the phone's network address.",
  when: 'Only when you tap to get a forecast.',
};

export const NWS_SOURCE: LiveSource = {
  title: 'Wind forecast',
  name: 'National Weather Service API',
  url: 'https://www.weather.gov/documentation/services-web-api',
  license: 'Public domain',
  credit: 'National Weather Service, NOAA',
  dataDate: 'Live, fetched when you ask',
};

/** The sentence before the list of requests. */
export function requestsLead(n: number): string {
  if (n <= 0) return 'Nothing else leaves the phone.';
  const count = n === 1 ? 'One kind' : n === 2 ? 'Two kinds' : n === 3 ? 'Three kinds' : `${n} kinds`;
  return `${count} of request ${n === 1 ? 'does' : 'do'} leave the phone. Each one shows the server that answers it something:`;
}

export function outgoingRequests(has: { downloads: boolean; weather: boolean }): OutgoingRequest[] {
  return [...(has.downloads ? [DOWNLOADS_REQUEST] : []), ...(has.weather ? [WIND_REQUEST] : [])];
}

export function liveSources(has: { weather: boolean }): LiveSource[] {
  return has.weather ? [NWS_SOURCE] : [];
}
