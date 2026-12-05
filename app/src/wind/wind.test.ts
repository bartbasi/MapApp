// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { isSector, normalizeDeg, pointOf, POINTS, pointWords, sectorCenterDeg, sectorOf, sectorRuns, tidySectors } from './compass';
import { LIGHT_WIND_KMH, rateHour } from './rating';

const N = 0;
const NNE = 1;
const E = 4;
const S = 8;
const W = 12;
const NW = 14;
const NNW = 15;

describe('the compass', () => {
  it('brings any number of degrees into 0 up to 360', () => {
    expect(normalizeDeg(0)).toBe(0);
    expect(normalizeDeg(360)).toBe(0);
    expect(normalizeDeg(720)).toBe(0);
    expect(normalizeDeg(-10)).toBe(350);
    expect(normalizeDeg(370)).toBe(10);
    expect(normalizeDeg(-370)).toBe(350);
    expect(normalizeDeg(359.999)).toBeCloseTo(359.999, 9);
    expect(Object.is(normalizeDeg(-0), -0) ? 0 : normalizeDeg(-0)).toBe(0);
  });

  it('puts each direction in its sector, with north straddling zero', () => {
    expect(sectorOf(0)).toBe(N);
    expect(sectorOf(360)).toBe(N);
    expect(sectorOf(5)).toBe(N);
    expect(sectorOf(355)).toBe(N);
    expect(sectorOf(348.75)).toBe(N);
    expect(sectorOf(348.74)).toBe(NNW);
    expect(sectorOf(11.24)).toBe(N);
    expect(sectorOf(11.25)).toBe(NNE);
    expect(sectorOf(90)).toBe(E);
    expect(sectorOf(180)).toBe(S);
    expect(sectorOf(270)).toBe(W);
    expect(sectorOf(315)).toBe(NW);
    expect(sectorOf(-45)).toBe(NW);
    expect(sectorOf(359.99)).toBe(N);
    expect(sectorOf(719.9)).toBe(N);
    expect(sectorOf(-0.1)).toBe(N);
  });

  it('gives every whole degree to exactly one sector, 22 or 23 to each', () => {
    const count = new Array<number>(16).fill(0);
    for (let d = 0; d < 360; d++) count[sectorOf(d) as number]!++;
    expect(count.reduce((a, b) => a + b)).toBe(360);
    for (const c of count) expect(c === 22 || c === 23).toBe(true);
  });

  it('gives no sector for what is not a direction', () => {
    for (const bad of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY, '90' as unknown as number]) expect(sectorOf(bad)).toBeNull();
  });

  it('names a sector in letters and in words, and gives its middle', () => {
    expect(POINTS).toHaveLength(16);
    expect(pointOf(N)).toBe('N');
    expect(pointOf(NNW)).toBe('NNW');
    expect(pointOf(16)).toBe('N');
    expect(pointOf(-1)).toBe('NNW');
    expect(pointWords(NNW)).toBe('north-north-west');
    expect(pointWords(E)).toBe('east');
    expect(sectorCenterDeg(N)).toBe(0);
    expect(sectorCenterDeg(NNW)).toBe(337.5);
    for (let s = 0; s < 16; s++) expect(sectorOf(sectorCenterDeg(s))).toBe(s);
  });

  it('keeps a set of sectors once each, in order, and drops what is not one', () => {
    expect(tidySectors([15, 0, 1, 0, 15])).toEqual([0, 1, 15]);
    expect(tidySectors([3, 16, -1, 2.5, '4', null, 4])).toEqual([3, 4]);
    expect(isSector(15)).toBe(true);
    expect(isSector(16)).toBe(false);
  });

  it('joins sectors into runs round the compass, through north', () => {
    expect(sectorRuns([])).toEqual([]);
    expect(sectorRuns([N])).toEqual([[N, N]]);
    expect(sectorRuns([NNW, N, NNE])).toEqual([[NNW, NNE]]);
    expect(sectorRuns([N, NNE, 2, S, 9, NNW])).toEqual([
      [S, 9],
      [NNW, 2],
    ]);
    expect(sectorRuns([E, W])).toEqual([
      [E, E],
      [W, W],
    ]);
    expect(sectorRuns(Array.from({ length: 16 }, (_, i) => i))).toEqual([[0, 15]]);
    // All but one: a single run that starts after the gap and ends before it.
    expect(sectorRuns(Array.from({ length: 16 }, (_, i) => i).filter((i) => i !== 3))).toEqual([[4, 2]]);
  });
});

describe('rating an hour for a stand', () => {
  // A stand that wants the wind out of the north-west quarter, through north.
  const good = [NW, NNW, N, NNE];

  it('is good when the wind is from a marked direction and poor otherwise', () => {
    expect(rateHour(good, 315, 15)).toEqual({ rating: 'good', calm: false, sector: NW, light: false });
    expect(rateHour(good, 180, 15)).toEqual({ rating: 'poor', calm: false, sector: S, light: false });
    expect(rateHour(good, 90, 15).rating).toBe('poor');
  });

  it('handles directions that wrap past north', () => {
    for (const deg of [350, 355, 359.9, 0, 0.1, 5, 11, 360, 365, 715, -5, -10, -355]) {
      expect(rateHour(good, deg, 15).rating, `${deg} degrees`).toBe('good');
    }
    // The edges of the marked quarter: NW begins at 303.75, NNE ends just before 33.75.
    expect(rateHour(good, 303.75, 15).rating).toBe('good');
    expect(rateHour(good, 303.74, 15).rating).toBe('poor');
    expect(rateHour(good, 33.74, 15).rating).toBe('good');
    expect(rateHour(good, 33.75, 15).rating).toBe('poor');
    expect(rateHour(good, 393.74, 15).rating).toBe('good');
    expect(rateHour(good, -326.25, 15).rating).toBe('poor');
  });

  it('rates a stand whose only good wind is north on both sides of zero', () => {
    expect(rateHour([N], 349, 10).rating).toBe('good');
    expect(rateHour([N], 11, 10).rating).toBe('good');
    expect(rateHour([N], 348, 10).rating).toBe('poor');
    expect(rateHour([N], 12, 10).rating).toBe('poor');
  });

  it('rates a stand whose only good wind is north-north-west, which does not reach zero', () => {
    expect(rateHour([NNW], 337.5, 10).rating).toBe('good');
    expect(rateHour([NNW], 348.7, 10).rating).toBe('good');
    expect(rateHour([NNW], 349, 10).rating).toBe('poor');
    expect(rateHour([NNW], 0, 10).rating).toBe('poor');
  });

  it('never guesses: no direction, or no marked directions, is unknown', () => {
    expect(rateHour(good, null, 15)).toEqual({ rating: 'unknown', calm: false, sector: null, light: false });
    expect(rateHour(good, Number.NaN, 15).rating).toBe('unknown');
    expect(rateHour([], 315, 15)).toEqual({ rating: 'unknown', calm: false, sector: NW, light: false });
  });

  it('flags a light wind and still rates it by its direction', () => {
    expect(rateHour(good, 0, LIGHT_WIND_KMH - 0.1)).toEqual({ rating: 'good', calm: false, sector: N, light: true });
    expect(rateHour(good, 180, 2)).toEqual({ rating: 'poor', calm: false, sector: S, light: true });
    expect(rateHour(good, 0, LIGHT_WIND_KMH).light).toBe(false);
    expect(rateHour(good, 0, null).light).toBe(false);
  });

  it('does not rate a calm hour, whatever direction the forecast carries', () => {
    expect(rateHour(good, 0, 0)).toEqual({ rating: 'unknown', calm: true, sector: N, light: false });
    expect(rateHour(good, 180, 0.8)).toEqual({ rating: 'unknown', calm: true, sector: S, light: false });
    // Half a mile an hour shows as 1 mph and is rated.
    expect(rateHour(good, 0, 0.81)).toEqual({ rating: 'good', calm: false, sector: N, light: true });
  });

  it('every marked set rates every degree the same as its sector', () => {
    for (const set of [[N], [NNW, N], [E, S, W], Array.from({ length: 16 }, (_, i) => i)]) {
      for (let d = -720; d <= 720; d += 0.25) {
        const s = sectorOf(d) as number;
        expect(rateHour(set, d, 20).rating).toBe(set.includes(s) ? 'good' : 'poor');
      }
    }
  });
});
