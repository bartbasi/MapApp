// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Street suggestions while typing: prefix match on the key's words, tolerant
// of a left-out direction, street type or road designator, nearest first.

import { describe, expect, it } from 'vitest';
import { suggestStreets } from './suggest';
import { indexOf, street } from './test-address-tiles';

const idx = indexOf([], [
  street({ name: 'N 1st St', key: 'N 1ST ST', zip: '61820', x: -88.24, y: 40.11 }),
  street({ name: 'W Main St', key: 'W MAIN ST', zip: '61820', x: -88.25, y: 40.11 }),
  street({ name: 'W Main St', key: 'W MAIN ST', zip: '61801', x: -88.2, y: 40.11 }),
  street({ name: 'Main Cross Rd', key: 'MAIN CROSS RD', zip: '61820', x: -88.3, y: 40.11 }),
  street({ name: 'Lake Main Rd', key: 'LK MAIN RD', zip: '61820', x: -88.24, y: 40.11 }),
  street({ name: 'Co Rd 1200 N', key: 'CR 1200 N', zip: '61822', x: -88.29, y: 40.05 }),
  street({ name: 'Prospect Ave N', key: 'PROSPECT AVE N', zip: '61820', x: -88.26, y: 40.12 }),
  street({ name: 'Northwood Dr', key: 'NORTHWOOD DR', zip: '61821', x: -88.27, y: 40.13 }),
  street({ name: 'US Hwy 45', key: 'US 45', zip: '61863', x: -88.27, y: 39.91 }),
]);
const names = (text: string, near?: [number, number]) => suggestStreets(idx, text, near ? { near } : {}).map((s) => s.line);

describe('suggestStreets', () => {
  it('matches the start of a word in short or long form', () => {
    expect(names('fir')).toEqual(['N 1st St, 61820']);
    expect(names('1s')).toEqual(['N 1st St, 61820']);
    expect(names('north fi')).toEqual(['N 1st St, 61820']);
    // NORTH is the long form of N; a direction at the end of a key is not where a name starts.
    expect(names('nor')).toEqual(['N 1st St, 61820', 'Northwood Dr, 61821']);
  });

  it('lets the user leave out a direction, a street type or a road designator', () => {
    expect(names('main')).toEqual(['Main Cross Rd, 61820', 'W Main St, 61801', 'W Main St, 61820']);
    expect(names('1200')).toEqual(['Co Rd 1200 N, 61822']);
    expect(names('45')).toEqual(['US Hwy 45, 61863']);
    expect(names('main st')).toEqual(['W Main St, 61801', 'W Main St, 61820']);
  });

  it('passes over a typed direction or designator the key does not have', () => {
    expect(names('county road 12')).toEqual(['Co Rd 1200 N, 61822']);
    expect(names('n prospect')).toEqual(['Prospect Ave N, 61820']);
    expect(names('us highway 4')).toEqual(['US Hwy 45, 61863']);
  });

  it('does not skip a word that is part of the name, nor match on a street type alone', () => {
    expect(names('main')).not.toContain('Lake Main Rd, 61820');
    expect(names('st')).toEqual([]);
  });

  it('takes a trailing space as the end of a word', () => {
    expect(names('main ')).toEqual(['Main Cross Rd, 61820', 'W Main St, 61801', 'W Main St, 61820']);
    expect(names('mai ')).toEqual([]);
  });

  it('reads past the house number, and keeps it in the text to fill in', () => {
    const s = suggestStreets(idx, '102 n fir');
    expect(s.map((x) => x.fill)).toEqual(['102 N 1st St, 61820']);
    expect(suggestStreets(idx, '103 1/2 fir')[0]!.fill).toBe('103 1/2 N 1st St, 61820');
    // "2701 1200" could be a number on 1200, or a street starting 2701: both are tried.
    expect(suggestStreets(idx, '2701 1200')[0]!.fill).toBe('2701 Co Rd 1200 N, 61822');
  });

  it('orders by distance from the given point and caps the list', () => {
    expect(names('main', [-88.2, 40.11])).toEqual(['W Main St, 61801', 'W Main St, 61820', 'Main Cross Rd, 61820']);
    const near = suggestStreets(idx, 'main', { near: [-88.2, 40.11], limit: 2 });
    expect(near.map((s) => s.zip)).toEqual(['61801', '61820']);
    expect(near[0]!.distanceM).toBe(0);
    expect(near[1]!.distanceM).toBeGreaterThan(4000);
  });

  it('puts streets with the typed direction first, nearest first within each group', () => {
    const mattis = indexOf([], [
      street({ name: 'S Mattis Ave', key: 'S MATTIS AVE', zip: '61821', x: -88.2785, y: 40.105 }),
      street({ name: 'N Mattis Ave', key: 'N MATTIS AVE', zip: '61821', x: -88.2785, y: 40.13 }),
      street({ name: 'Mattis Ct', key: 'MATTIS CT', zip: '61821', x: -88.28, y: 40.12 }),
    ]);
    const near: [number, number] = [-88.2785, 40.1];
    const lines = (text: string) => suggestStreets(mattis, text, { near }).map((s) => s.line);
    // S Mattis is nearer, but the user typed n.
    expect(lines('2001 n matt')).toEqual(['N Mattis Ave, 61821', 'S Mattis Ave, 61821', 'Mattis Ct, 61821']);
    expect(lines('2001 s matt')).toEqual(['S Mattis Ave, 61821', 'Mattis Ct, 61821', 'N Mattis Ave, 61821']);
    // With no direction typed, distance alone.
    expect(lines('2001 matt')).toEqual(['S Mattis Ave, 61821', 'Mattis Ct, 61821', 'N Mattis Ave, 61821']);
    // A cap keeps the street with the typed direction even when it is the farthest.
    expect(suggestStreets(mattis, 'north matt', { near, limit: 1 }).map((s) => s.line)).toEqual(['N Mattis Ave, 61821']);
    // Without a point, the same groups, then by name.
    expect(suggestStreets(mattis, 'n matt').map((s) => s.line)).toEqual(['N Mattis Ave, 61821', 'Mattis Ct, 61821', 'S Mattis Ave, 61821']);
  });

  it('suggests nothing for empty text or punctuation', () => {
    expect(names('')).toEqual([]);
    expect(names('  ')).toEqual([]);
    expect(names('--')).toEqual([]);
  });
});
