// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { NOTHING_ELSE_TEXT, NWS_SOURCE, liveSources, outgoingRequests, requestsLead } from './outgoing';

describe('what leaves the phone (D21)', () => {
  it('lists only the requests this build can make', () => {
    expect(outgoingRequests({ downloads: true, weather: true }).map((r) => r.what)).toEqual(['Map downloads', 'Wind forecast']);
    expect(outgoingRequests({ downloads: false, weather: true }).map((r) => r.what)).toEqual(['Wind forecast']);
    expect(outgoingRequests({ downloads: false, weather: false })).toEqual([]);
  });

  it('says what the weather service sees: the rounded place and the network address', () => {
    const [wind] = outgoingRequests({ downloads: false, weather: true });
    expect(wind?.to).toBe('The National Weather Service');
    expect(wind?.sees).toMatch(/rounded to about half a mile/);
    expect(wind?.sees).toMatch(/network address/);
    expect(wind?.when).toMatch(/Only when you tap/);
  });

  it('leads the list with a sentence that fits the count', () => {
    expect(requestsLead(0)).toBe('Nothing else leaves the phone.');
    expect(requestsLead(1)).toMatch(/^One kind of request does leave the phone\./);
    expect(requestsLead(2)).toMatch(/^Two kinds of request do leave the phone\./);
    expect(NOTHING_ELSE_TEXT).toMatch(/no analytics/);
  });

  it('credits the National Weather Service with the suggested credit, where wind is offered', () => {
    expect(liveSources({ weather: true })).toEqual([NWS_SOURCE]);
    expect(liveSources({ weather: false })).toEqual([]);
    expect(NWS_SOURCE.credit).toBe('National Weather Service, NOAA');
    expect(NWS_SOURCE.license).toBe('Public domain');
    expect(NWS_SOURCE.url.startsWith('https://www.weather.gov/')).toBe(true);
  });

  it('uses no em dash in anything the user reads', () => {
    const all = [NOTHING_ELSE_TEXT, ...outgoingRequests({ downloads: true, weather: true }).flatMap((r) => [r.what, r.to, r.sees, r.when]), ...Object.values(NWS_SOURCE)];
    for (const t of all) expect(t).not.toMatch(/—/);
  });
});
