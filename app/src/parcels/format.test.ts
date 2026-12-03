// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { compassPoint } from './format';
import { bearingOf } from './local-frame';

describe('compassPoint', () => {
  it('names the eight points', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315].map(compassPoint)).toEqual(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
  });

  it('wraps around past north', () => {
    expect(compassPoint(359.9)).toBe('N');
    expect(compassPoint(337.6)).toBe('N');
    expect(compassPoint(337.4)).toBe('NW');
    expect(compassPoint(360)).toBe('N');
    expect(compassPoint(361)).toBe('N');
    expect(compassPoint(-10)).toBe('N');
    expect(compassPoint(-30)).toBe('NW');
    expect(compassPoint(720 + 90)).toBe('E');
  });

  it('splits at the half-way bearings', () => {
    expect(compassPoint(22.4)).toBe('N');
    expect(compassPoint(22.5)).toBe('NE');
    expect(compassPoint(202.6)).toBe('SW');
  });
});

describe('bearingOf', () => {
  it('measures clockwise from north and stays in 0 up to 360', () => {
    expect(bearingOf(0, 1)).toBe(0);
    expect(bearingOf(1, 0)).toBe(90);
    expect(bearingOf(0, -1)).toBe(180);
    expect(bearingOf(-1, 0)).toBe(270);
    expect(bearingOf(-1e-12, 1)).toBeGreaterThan(359.99);
    expect(bearingOf(-1e-12, 1)).toBeLessThan(360);
    expect(bearingOf(0, 0)).toBe(0);
  });
});
