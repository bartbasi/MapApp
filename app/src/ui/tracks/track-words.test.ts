// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { itemsText, pointsText, recordedText, refusedText, savedFileText, trackDistanceShort, trackDistanceText, trackTimeText, cutOffCount, cutOffText } from './track-words';
import { problemText } from '../../tracks/track-text';

const NBSP = ' ';

describe('the track screens’ words', () => {
  it('gives a length in feet up to half a mile, then in miles', () => {
    expect(trackDistanceText(381)).toBe(`1,250${NBSP}ft (381${NBSP}m)`);
    expect(trackDistanceShort(381)).toBe(`1,250${NBSP}ft`);
    expect(trackDistanceShort(1609.344)).toBe(`1.0${NBSP}mi`);
  });

  it('gives no time for a track with no times', () => {
    expect(trackTimeText({ durationMs: null })).toBeNull();
    expect(trackTimeText(null)).toBeNull();
    expect(trackTimeText({ durationMs: 12 * 60_000 + 5000 })).toBe('12 min');
  });

  it('counts waypoints and tracks for a file, leaving out what is not there', () => {
    expect(itemsText(8, 2)).toBe('8 waypoints and 2 tracks');
    expect(itemsText(1, 0)).toBe('1 waypoint');
    expect(itemsText(0, 1)).toBe('1 track');
    expect(savedFileText(8, 2, 'f.gpx')).toBe('Saved 8 waypoints and 2 tracks to f.gpx. Photos stay on this phone.');
    expect(savedFileText(0, 1, 'f.gpx')).toBe('Saved 1 track to f.gpx.');
  });

  it('says when a track was recorded, or read from a file', () => {
    const start = new Date(2026, 11, 5, 14, 10).getTime();
    const end = new Date(2026, 11, 5, 14, 45).getTime();
    expect(recordedText({ origin: 'recorded', createdAt: new Date(start).toISOString() }, { startMs: start, endMs: end })).toBe('Recorded December 5, 2026, 2:10 PM to 2:45 PM.');
    expect(recordedText({ origin: 'import', createdAt: new Date(end).toISOString() }, { startMs: null, endMs: null })).toBe('Read from a file December 5, 2026, 2:45 PM. The file gave no times.');
    expect(pointsText(1)).toBe('1 point');
    expect(pointsText(1820)).toBe('1,820 points');
  });

  it('never says recording goes on by itself when the recorder refused to start', () => {
    expect(refusedText('location-off', true)).toBe('Location is switched off on this phone. Switch it on, then start recording again.');
    expect(refusedText('location-off', false)).toBe('Location is switched off on this phone. Switch it on, then tap Go on again.');
    expect(refusedText('denied', true)).toBe(problemText('denied'));
  });
});

describe('a recording that was cut off', () => {
  const ended = { endMs: 5 };
  const cut = { endMs: null };

  it('counts runs with no end, but not the open run of a track being recorded', () => {
    expect(cutOffCount([], false)).toBe(0);
    expect(cutOffCount([ended, ended], false)).toBe(0);
    expect(cutOffCount([cut, ended], false)).toBe(1);
    expect(cutOffCount([cut, cut, ended], false)).toBe(2);
    expect(cutOffCount([ended, cut], true)).toBe(0);
    expect(cutOffCount([cut, cut], true)).toBe(1);
    // A track that was cut off and never gone on with: its last run has no end either.
    expect(cutOffCount([ended, cut], false)).toBe(1);
  });

  it('says so in the panel, and says nothing when it never happened', () => {
    expect(cutOffText(0)).toBe('');
    expect(cutOffText(1)).toMatch(/^The phone closed the app once during this recording/);
    expect(cutOffText(3)).toMatch(/closed the app 3 times/);
  });
});
