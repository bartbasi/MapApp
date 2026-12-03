// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The key and house number rules agree with pipeline/lib/addrnorm.py on
// every case of the fixture, and on the README's examples.

import { describe, expect, it } from 'vitest';
import { decimalValue, looseKey, parseHouse, parseTypedHouse, streetKey } from './address-key';
import { loadFixture } from './test-fixture';

const fixture = loadFixture();
const asPair = (h: { prefix: string; number: number } | null): [string, number] | null => (h ? [h.prefix, h.number] : null);

describe('street key: agreement with the Python reference', () => {
  it(`gives the same key and loose key for all ${fixture.keys.length} typed names`, () => {
    const wrong = fixture.keys.filter((c) => streetKey(c.in) !== c.key || looseKey(streetKey(c.in)) !== c.loose);
    expect(wrong.map((c) => ({ ...c, got: streetKey(c.in), gotLoose: looseKey(streetKey(c.in)) }))).toEqual([]);
    expect(fixture.keys.length).toBeGreaterThan(300);
  });

  it('gives the same loose key on keys written directly', () => {
    for (const c of fixture.loose) expect(looseKey(c.in), c.in).toBe(c.loose);
  });

  it(`makes the key the archives store from every Census street name (${fixture.storedKeys.length})`, () => {
    const wrong = fixture.storedKeys.filter((c) => streetKey(c.name) !== c.key);
    expect(wrong).toEqual([]);
  });
});

describe('street key: the README examples', () => {
  it('writes the same street the same way', () => {
    for (const n of ['West Main Street', 'W Main St', 'w. main st']) expect(streetKey(n)).toBe('W MAIN ST');
    for (const n of ['County Road 1200 North', 'CR 1200 N', 'Co Rd 1200 N']) expect(streetKey(n)).toBe('CR 1200 N');
    for (const n of ['IL-130', 'State Rte 130']) expect(streetKey(n)).toBe('SR 130');
    expect(streetKey('N First St')).toBe('N 1ST ST');
    expect(streetKey('Illinois St')).toBe('ILLINOIS ST');
    expect(streetKey('State St')).toBe('STATE ST');
  });

  it('loosens a key down to its core, never to nothing', () => {
    expect(looseKey('W MAIN ST')).toBe('MAIN');
    expect(looseKey('CR 1200 N')).toBe('1200');
    expect(looseKey('ST')).toBe('ST');
  });
});

describe('house numbers: agreement with the Python reference', () => {
  it(`splits all ${fixture.houses.length} typed numbers the same way`, () => {
    for (const c of fixture.houses) {
      expect(asPair(parseHouse(c.in)), `house(${JSON.stringify(c.in)})`).toEqual(c.house);
      expect(asPair(parseTypedHouse(c.in)), `typed_house(${JSON.stringify(c.in)})`).toEqual(c.typed);
    }
  });

  it('reads digits of any script as Python int() does', () => {
    expect(decimalValue('123')).toBe(123);
    expect(decimalValue('١٢٣')).toBe(123);
    expect(decimalValue('１２３')).toBe(123);
    expect(decimalValue('𝟗𝟖')).toBe(98);
  });
});
