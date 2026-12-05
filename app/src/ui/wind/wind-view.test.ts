// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { MemoryDocumentStore } from '../../platform/documents';
import { STALE_AFTER_MS } from '../../wind/wind-text';
import { readNoteSeen, saveNoteSeen, WIND_NOTE_COLLECTION } from './wind-note';
import { FIRST_HOURS, arrowDeg, forecastPlaceMoved, forecastView, groupByDay, rowArrowDeg, toggleSector } from './wind-view';
import { ALL_OVER_TEXT, MOVED_TEXT, invitesMarks, moreHoursText, staleText } from './wind-words';

const H = 3_600_000;
// Local times, so the test reads the same in any time zone.
const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
const NOW = at(5, 14) + 20 * 60_000;
const PLACE = { lat: 39.84, lng: -88.95 };

function forecast(hours: { timeMs: number; dirDeg: number | null; speedKmh: number | null; gustKmh: number | null }[], fetchedAt = new Date(NOW - 10 * 60_000).toISOString()) {
  return { at: PLACE, fetchedAt, hours };
}

describe('the wind section of a saved forecast', () => {
  const hours = [
    { timeMs: at(5, 13), dirDeg: 180, speedKmh: 20, gustKmh: null },
    { timeMs: at(5, 14), dirDeg: 315, speedKmh: 19.3, gustKmh: 40 },
    { timeMs: at(5, 15), dirDeg: 180, speedKmh: 19.3, gustKmh: null },
    { timeMs: at(6, 0), dirDeg: 0, speedKmh: 3, gustKmh: null },
  ];

  it('starts "now" at the first hour that is not over, and lists the hours after it', () => {
    const v = forecastView(forecast(hours), { lat: 39.8412, lng: -88.9497 }, [], NOW);
    expect(v.now).toMatchObject({ point: 'NW', from: 'From the north-west', speed: '12 mph', gust: 'gusts 25 mph', toDeg: 135, toWords: 'south-east', rating: 'unknown' });
    expect(v.rows.map((r) => r.time)).toEqual(['3 PM', '12 AM']);
    expect(v.rows.map((r) => r.day)).toEqual(['Today', 'Tomorrow']);
    expect(v.rated).toBe(false);
    expect(v.allOver).toBe(false);
    expect(v.moved).toBe(false);
    expect(v.stale).toBe(false);
    expect(v.source).toBe('National Weather Service forecast, fetched 10 minutes ago.');
  });

  it('rates the hours once a direction is marked, and flags a light wind', () => {
    const v = forecastView(forecast(hours), PLACE, [14], NOW);
    expect(v.rated).toBe(true);
    expect(v.now?.rating).toBe('good');
    expect(v.rows.map((r) => [r.rating, r.light])).toEqual([
      ['poor', false],
      ['poor', true],
    ]);
  });

  it('rates a stand whose good winds pass through north', () => {
    const good = [14, 15, 0, 1]; // NW, NNW, N, NNE
    const dirs = [350, 5, 320, 300, 20, 35, 180, 337, 11.25, 303.75, 33.75];
    const want = ['good', 'good', 'good', 'poor', 'good', 'poor', 'poor', 'good', 'good', 'good', 'poor'];
    const hs = [{ timeMs: at(5, 14), dirDeg: 90, speedKmh: 15, gustKmh: null }, ...dirs.map((d, i) => ({ timeMs: at(5, 15) + i * H, dirDeg: d, speedKmh: 15, gustKmh: null }))];
    const v = forecastView(forecast(hs), PLACE, good, NOW);
    expect(v.now?.rating).toBe('poor');
    expect(v.rows.map((r) => r.rating)).toEqual(want);
  });

  it('says a forecast is old after three hours, and when every hour is over', () => {
    const old = forecast(hours, new Date(NOW - STALE_AFTER_MS - 60_000).toISOString());
    expect(forecastView(old, PLACE, [], NOW).stale).toBe(true);
    expect(forecastView(old, PLACE, [], NOW - 2 * 60_000).stale).toBe(false);
    const over = forecastView(forecast(hours), PLACE, [], at(6, 1));
    expect(over.allOver).toBe(true);
    expect(over.now).toBeNull();
    expect(over.rows).toEqual([]);
    expect(staleText(4 * H)).toBe('This forecast was fetched 4 hours ago. The wind may have changed since. Get it again for the latest forecast.');
    expect(ALL_OVER_TEXT).toMatch(/^Every hour/);
  });

  it('names no direction for a calm hour, now or in a row', () => {
    const calm = [
      { timeMs: at(5, 14), dirDeg: 270, speedKmh: 0.5, gustKmh: null },
      { timeMs: at(5, 15), dirDeg: 270, speedKmh: 0.5, gustKmh: null },
      { timeMs: at(5, 16), dirDeg: 270, speedKmh: 10, gustKmh: null },
    ];
    const v = forecastView(forecast(calm), PLACE, [12], NOW);
    expect(v.now).toMatchObject({ point: '', from: '', toDeg: null, speed: 'Calm' });
    expect(v.rows.map(rowArrowDeg)).toEqual([null, 90]);
  });

  it('says nothing is known where the forecast gives no direction', () => {
    const v = forecastView(forecast([{ timeMs: at(5, 14), dirDeg: null, speedKmh: 10, gustKmh: null }]), PLACE, [0], NOW);
    expect(v.now).toMatchObject({ point: '', from: '', toDeg: null, speed: '6 mph', rating: 'unknown' });
  });

  it('groups the rows by day', () => {
    const v = forecastView(forecast(hours), PLACE, [], at(5, 9));
    const g = groupByDay(v.rows);
    expect(g.map((x) => [x.day, x.rows.length])).toEqual([
      ['Today', 2],
      ['Tomorrow', 1],
    ]);
    expect(groupByDay([])).toEqual([]);
  });

  it('shows the first two days of hours, then offers the rest', () => {
    expect(FIRST_HOURS).toBeGreaterThanOrEqual(48);
    expect(moreHoursText(120)).toBe('Show the other 120 hours');
    expect(moreHoursText(1)).toBe('Show the last hour');
  });
});

describe('a forecast fetched for another spot', () => {
  it('is the same spot while the place sent would be the same', () => {
    expect(forecastPlaceMoved(PLACE, { lat: 39.8449, lng: -88.9549 })).toBe(false);
  });

  it('is the same spot after a short move that changes the rounding', () => {
    // 39.8451 rounds to 39.85; it is about 570 m from the place sent.
    expect(forecastPlaceMoved(PLACE, { lat: 39.8451, lng: -88.95 })).toBe(false);
    expect(forecastPlaceMoved(PLACE, { lat: 39.84, lng: -88.9449 })).toBe(false);
  });

  it('is another spot after a move of more than about 1 km', () => {
    expect(forecastPlaceMoved(PLACE, { lat: 39.86, lng: -88.95 })).toBe(true);
    expect(forecastPlaceMoved(PLACE, { lat: 39.84, lng: -88.93 })).toBe(true);
    expect(forecastPlaceMoved(PLACE, { lat: 40.11, lng: -88.24 })).toBe(true);
    expect(MOVED_TEXT).toMatch(/before it was moved/);
  });
});

describe('marking good winds', () => {
  it('switches a point on and off, keeping the marks tidy', () => {
    expect(toggleSector([], 0)).toEqual([0]);
    expect(toggleSector([0, 15], 14)).toEqual([0, 14, 15]);
    expect(toggleSector([0, 14, 15], 0)).toEqual([14, 15]);
    expect(toggleSector([3, 3, 1], 2)).toEqual([1, 2, 3]);
  });

  it('points the arrow where the wind blows to', () => {
    expect(arrowDeg(0)).toBe(180);
    expect(arrowDeg(315)).toBe(135);
    expect(arrowDeg(180)).toBe(0);
    expect(arrowDeg(null)).toBeNull();
  });

  it('invites marks on a tree stand with none marked, and nowhere else', () => {
    expect(invitesMarks('tree-stand', 0)).toBe(true);
    expect(invitesMarks('tree-stand', 2)).toBe(false);
    expect(invitesMarks('trail-camera', 0)).toBe(false);
    expect(invitesMarks('corner', 0)).toBe(false);
  });
});

describe('the note before the first forecast', () => {
  it('is remembered once confirmed', async () => {
    const store = new MemoryDocumentStore();
    expect(await readNoteSeen(store)).toBe(false);
    await saveNoteSeen(store);
    expect(await readNoteSeen(store)).toBe(true);
  });

  it('is asked again when the document does not read', async () => {
    const store = new MemoryDocumentStore();
    await store.put(WIND_NOTE_COLLECTION, 'view', '{"noteSeen":"yes"}');
    expect(await readNoteSeen(store)).toBe(false);
    await store.put(WIND_NOTE_COLLECTION, 'view', 'null');
    expect(await readNoteSeen(store)).toBe(false);
  });
});
