// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { WIND_PRIVACY_NOTE, ageText, dayLabel, directionText, failureText, goodWindsText, gustText, hourRows, mph, sourceLine, speedText, windSentence } from './wind-text';

const H = 3_600_000;

describe('wind in words and figures', () => {
  it('shows speed in whole miles an hour, and calm as calm', () => {
    expect(mph(16.09344)).toBe(10);
    expect(speedText(16.09344)).toBe('10 mph');
    expect(speedText(33.3)).toBe('21 mph');
    expect(speedText(0.5)).toBe('Calm');
    expect(speedText(0)).toBe('Calm');
    expect(speedText(null)).toBe('');
  });

  it('says a gust only when it is well over the wind', () => {
    expect(gustText(16, 40)).toBe('gusts 25 mph');
    expect(gustText(16, 20)).toBe('');
    expect(gustText(null, 20)).toBe('gusts 12 mph');
    expect(gustText(16, null)).toBe('');
  });

  it('names a direction by letters and degrees', () => {
    expect(directionText(340, 15)).toBe('NNW (340°)');
    expect(directionText(359.6, 0)).toBe('N (0°)');
    expect(directionText(null, null)).toBe('');
  });

  it('puts an hour into one line', () => {
    expect(windSentence({ dirDeg: 340, speedKmh: 19.3, gustKmh: 40 }, 15)).toBe('From the north-north-west, 12 mph, gusts 25 mph');
    expect(windSentence({ dirDeg: 90, speedKmh: 8, gustKmh: null }, 4)).toBe('From the east, 5 mph');
    expect(windSentence({ dirDeg: 90, speedKmh: 0.2, gustKmh: null }, 4)).toBe('Calm');
    expect(windSentence({ dirDeg: null, speedKmh: 8, gustKmh: null }, null)).toBe('5 mph');
    expect(windSentence({ dirDeg: 90, speedKmh: null, gustKmh: null }, 4)).toBe('From the east');
    expect(windSentence({ dirDeg: null, speedKmh: null, gustKmh: null }, null)).toBe('No wind in the forecast for this hour');
  });

  it('says the marked directions as runs, through north', () => {
    expect(goodWindsText([])).toBe('None marked yet');
    expect(goodWindsText([0])).toBe('North');
    expect(goodWindsText([14, 15, 0, 1])).toBe('North-west to north-north-east');
    expect(goodWindsText([0, 8, 9, 10])).toBe('South to south-west, and north');
    expect(goodWindsText([4, 8, 12])).toBe('East, south, and west');
    expect(goodWindsText(Array.from({ length: 16 }, (_, i) => i))).toBe('Any direction');
  });

  it('says how old a forecast is', () => {
    expect(ageText(0)).toBe('just now');
    expect(ageText(119_000)).toBe('just now');
    expect(ageText(25 * 60_000)).toBe('25 minutes ago');
    expect(ageText(H)).toBe('1 hour ago');
    expect(ageText(3.9 * H)).toBe('3 hours ago');
    expect(ageText(24 * H)).toBe('1 day ago');
    expect(ageText(50 * H)).toBe('2 days ago');
    expect(ageText(-5000)).toBe('just now');
    expect(sourceLine(3 * H)).toBe('National Weather Service forecast, fetched 3 hours ago.');
  });

  it('says why there is no forecast, and that the old one is still shown', () => {
    expect(failureText('no-connection', true)).toBe('No connection, so the forecast could not be fetched. The forecast below is the last one fetched.');
    expect(failureText('no-connection', false)).toBe('No connection, so the forecast could not be fetched.');
    expect(failureText('not-covered', true)).not.toMatch(/last one fetched/);
    expect(failureText('service', false)).toMatch(/Try again in a few minutes\.$/);
    expect(failureText('unreadable', true)).toMatch(/could not read/);
  });

  it('tells the user both things the service sees (D21)', () => {
    expect(WIND_PRIVACY_NOTE).toMatch(/National Weather Service/);
    expect(WIND_PRIVACY_NOTE).toMatch(/rounded to about half a mile/);
    expect(WIND_PRIVACY_NOTE).toMatch(/network address/);
    expect(WIND_PRIVACY_NOTE).not.toMatch(/—/);
  });
});

describe('the forecast as rows', () => {
  // Local times, so the test reads the same in any time zone.
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
  const now = at(5, 14) + 20 * 60_000;
  const hours = [
    { timeMs: at(5, 14), dirDeg: 340, speedKmh: 19.3, gustKmh: 40 },
    { timeMs: at(5, 15), dirDeg: 180, speedKmh: 19.3, gustKmh: null },
    { timeMs: at(5, 23), dirDeg: 0, speedKmh: 3, gustKmh: null },
    { timeMs: at(6, 0), dirDeg: null, speedKmh: 10, gustKmh: null },
    { timeMs: at(6, 1), dirDeg: 350, speedKmh: 10, gustKmh: null },
    { timeMs: at(7, 9), dirDeg: 350, speedKmh: 10, gustKmh: null },
  ];

  it('rates each hour for the stand and names each day once', () => {
    const rows = hourRows(hours, [14, 15, 0, 1], now);
    expect(rows.map((r) => r.rating)).toEqual(['good', 'poor', 'good', 'unknown', 'good', 'good']);
    expect(rows.map((r) => r.ratingLabel)).toEqual(['Good', 'Poor', 'Good', 'Not rated', 'Good', 'Good']);
    expect(rows.map((r) => r.day)).toEqual(['Today', '', '', 'Tomorrow', '', 'Mon, Dec 7']);
    expect(rows.map((r) => r.time)).toEqual(['2 PM', '3 PM', '11 PM', '12 AM', '1 AM', '9 AM']);
    expect(rows.map((r) => r.light)).toEqual([false, false, true, false, false, false]);
    expect(rows[0]!.wind).toBe('From the north-north-west, 12 mph, gusts 25 mph');
  });

  it('rates nothing when no direction is marked', () => {
    expect(hourRows(hours, [], now).every((r) => r.rating === 'unknown')).toBe(true);
  });

  it('names days from the phone\'s own calendar', () => {
    expect(dayLabel(at(5, 0), now)).toBe('Today');
    expect(dayLabel(at(5, 23), now)).toBe('Today');
    expect(dayLabel(at(6, 0), now)).toBe('Tomorrow');
    expect(dayLabel(at(4, 23), now)).toBe('Fri, Dec 4');
    // The last day of a month, and of a year.
    expect(dayLabel(new Date(2027, 0, 1, 3).getTime(), new Date(2026, 11, 31, 22).getTime())).toBe('Tomorrow');
  });
});
