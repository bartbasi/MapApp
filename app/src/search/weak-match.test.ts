// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { searchAddress } from './address-search';
import { indexOf, range, street } from './test-address-tiles';
import { isWeakMatch, withoutWeakMatch } from './weak-match';

// "N North St" keys to N N ST, whose loose key is N: a lone typed N finds it.
const north = range({ name: 'N North St', key: 'N N ST', hf: 200, ht: 298, zip: '62573', x0: -88.9, y0: 39.9, x1: -88.9, y1: 39.901 });
const franklin = range({ name: 'N Franklin St', key: 'N FRANKLIN ST', hf: 200, ht: 298, zip: '62523', x0: -88.95, y0: 39.84, x1: -88.95, y1: 39.841 });
const main = range({ name: 'W Main St', key: 'W MAIN ST', hf: 100, ht: 198, zip: '61820', x0: -88.24, y0: 40.11, x1: -88.239, y1: 40.11 });
const idx = indexOf([north, franklin, main], [street({ name: 'N North St', key: 'N N ST', zip: '62573' }), street({ name: 'N Franklin St', key: 'N FRANKLIN ST', zip: '62523' }), street({ name: 'W Main St', key: 'W MAIN ST', zip: '61820' })]);

describe('a match that rests on a direction alone', () => {
  it('is what the search gives for a misspelt street, and the screens show it as no street', () => {
    const r = searchAddress(idx, '214 N Frnklin St 62523');
    expect(r.streetKey).toBe('N');
    expect(r.results.map((x) => x.streetName)).toEqual(['N North St']);
    expect(isWeakMatch(r)).toBe(true);
    const shown = withoutWeakMatch(r);
    expect(shown).toMatchObject({ outcome: 'no-street', results: [], total: 0, notInZip: null });
    expect(shown.headline).toBe('No street by that name was found. Check the spelling, or type only the number and street.');
  });

  it('leaves a street found by its name alone, with or without words left out', () => {
    const exact = searchAddress(idx, '214 N Franklin St 62523');
    expect(withoutWeakMatch(exact)).toBe(exact);
    const town = searchAddress(idx, '150 W Main St Champaign');
    expect(town.ignoredWords).toEqual(['CHAMPAIGN']);
    expect(isWeakMatch(town)).toBe(false);
    const none = searchAddress(idx, '1 Nowhere Rd');
    expect(withoutWeakMatch(none)).toBe(none);
  });
});
