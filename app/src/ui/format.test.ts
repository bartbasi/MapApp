// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { formatArea, formatDistance, splitIds } from './format';

describe('splitIds', () => {
  it('picks out parcel IDs so they are kept on one line', () => {
    expect(splitIds('OWNER NAME, parcel 08-06-23-100-005')).toEqual([
      { text: 'OWNER NAME, parcel ', id: false },
      { text: '08-06-23-100-005', id: true },
    ]);
    expect(splitIds('Parcel 12345 · GPS accurate to about 13 ft (4 m)')).toEqual([
      { text: 'Parcel ', id: false },
      { text: '12345', id: true },
      { text: ' · GPS accurate to about 13 ft (4 m)', id: false },
    ]);
    expect(splitIds('No numbers here')).toEqual([{ text: 'No numbers here', id: false }]);
  });
});

// The words with ordinary spaces, for comparing.
const plain = (s: string) => s.replace(/ /g, ' ');

describe('formatDistance, exact', () => {
  it('gives whole feet under 1,000 ft with meters alongside', () => {
    expect(formatDistance(0)).toEqual({ imperial: '0 ft', metric: '0 m', text: '0 ft (0 m)' });
    expect(plain(formatDistance(30).text)).toBe('98 ft (30 m)');
    expect(plain(formatDistance(100.6).text)).toBe('330 ft (101 m)');
    expect(plain(formatDistance(304.6).imperial)).toBe('999 ft');
  });

  it('switches to miles to one decimal from 1,000 ft', () => {
    expect(plain(formatDistance(304.8).imperial)).toBe('0.2 mi');
    expect(plain(formatDistance(1609.344).text)).toBe('1.0 mi (1.6 km)');
    expect(plain(formatDistance(2414).imperial)).toBe('1.5 mi');
    expect(plain(formatDistance(999.4).metric)).toBe('999 m');
    expect(plain(formatDistance(999.6).metric)).toBe('1.0 km');
  });

  it('can keep feet up to a mile, with a thousands comma', () => {
    expect(plain(formatDistance(402.336, { milesFrom: 5280 }).imperial)).toBe('1,320 ft');
    expect(plain(formatDistance(1609.0, { milesFrom: 5280 }).imperial)).toBe('5,279 ft');
    expect(plain(formatDistance(1609.344, { milesFrom: 5280 }).imperial)).toBe('1.0 mi');
  });

  it('refuses nonsense', () => {
    expect(formatDistance(NaN).text).toBe('unknown');
    expect(formatDistance(-1).text).toBe('unknown');
  });
});

describe('formatDistance, about', () => {
  const about = (m: number) => plain(formatDistance(m, { rounding: 'about' }).text);
  it('rounds to 10 ft from 100 ft and never says 0', () => {
    expect(about(0.2)).toBe('1 ft (1 m)');
    expect(about(4)).toBe('13 ft (4 m)');
    expect(about(65)).toBe('210 ft (65 m)');
    expect(about(2000)).toBe('1.2 mi (2.0 km)');
  });
});

describe('formatArea', () => {
  it('gives acres with square feet under one acre', () => {
    // 50 ft by 150 ft: 7,500 sq ft.
    expect(plain(formatArea(7500 * 0.09290304).text)).toBe('0.17 acres (7,500 sq ft)');
    expect(plain(formatArea(696.77).text)).toBe('0.17 acres (7,500 sq ft)');
    expect(plain(formatArea(20 * 0.09290304).text)).toBe('under 0.01 acre (20 sq ft)');
    // 12,345 sq ft is rounded to 100.
    expect(plain(formatArea(12345 * 0.09290304).text)).toBe('0.28 acres (12,300 sq ft)');
  });

  it('gives acres alone from one acre', () => {
    expect(plain(formatArea(4046.8564224).text)).toBe('1.00 acre');
    expect(plain(formatArea(4046.8564224 * 2.345).text)).toBe('2.35 acres');
    expect(plain(formatArea(4046.8564224 * 160.04).text)).toBe('160.0 acres');
    expect(plain(formatArea(4046.8564224 * 1234.4).text)).toBe('1,234 acres');
    expect(formatArea(4046.8564224 * 3).sqft).toBe('');
  });

  it('refuses nonsense', () => {
    expect(formatArea(NaN).text).toBe('unknown');
  });
});
