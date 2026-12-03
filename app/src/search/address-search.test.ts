// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The search rule (pipeline/README.md, "The address search rule") on small
// made-up indexes: the three worked examples to 6 decimals, then each step's
// edge cases.

import { describe, expect, it } from 'vitest';
import { searchAddress } from './address-search';
import { indexOf, range, street } from './test-address-tiles';
import { EVEN_SPACING_NOTE } from './wording';

// The ranges of the README's worked examples, as the 2026 data has them.
const firstSt = range({ name: 'N 1st St', key: 'N 1ST ST', hf: 100, ht: 110, par: 'E', zip: '61820', x0: -88.238742, y0: 40.116332, x1: -88.238738, y1: 40.116823 });
const us45 = range({ name: 'US Hwy 45', key: 'US 45', hf: 399, ht: 201, par: 'O', zip: '61863', x0: -88.275818, y0: 39.908347, xm: -88.274139, ym: 39.910622, x1: -88.273661, y1: 39.91324 });
const chestnut = { ...us45, name: 'S Chestnut St', key: 'S CHESTNUT ST' };
const cr1200 = range({ name: 'Co Rd 1200 N', key: 'CR 1200 N', hf: 3199, ht: 1801, par: 'O', zip: '61822', x0: -88.294939, y0: 40.054837, x1: -88.27605, y1: 40.054645 });
const cr1200Homer = range({ name: 'Co Rd 1200 N', key: 'CR 1200 N', hf: 2799, ht: 2701, par: 'O', zip: '61849', x0: -87.96, y0: 40.0548, x1: -87.958223, y1: 40.054804 });

const streetsFor = (...rs: ReturnType<typeof range>[]) =>
  rs.map((r) => street({ name: r.name, key: r.key, zip: r.zip, x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, w: Math.min(r.x0, r.x1), s: Math.min(r.y0, r.y1), e: Math.max(r.x0, r.x1), n: Math.max(r.y0, r.y1), lo: Math.min(r.hf, r.ht), hi: Math.max(r.hf, r.ht) }));

const worked = indexOf([firstSt, us45, chestnut, cr1200, cr1200Homer], streetsFor(firstSt, us45, chestnut, cr1200, cr1200Homer));

const at = (r: { position: [number, number] }) => r.position.map((v) => Number(v.toFixed(6)));

describe('the README worked examples', () => {
  it('1: 102 N First St, Champaign 61820', () => {
    const r = searchAddress(worked, '102 N First St, Champaign 61820');
    expect(r).toMatchObject({ streetKey: 'N 1ST ST', match: 'exact', outcome: 'found', notInZip: null, total: 1 });
    expect(at(r.results[0]!)).toEqual([-88.238741, 40.11643]);
    expect(r.results[0]).toMatchObject({ kind: 'number-on-block', placement: 'block', line: 'About 102 N 1st St, 61820', zip: '61820', note: EVEN_SPACING_NOTE });
    expect(r.results[0]!.extent).toEqual({ kind: 'block', from: [-88.238742, 40.116332], to: [-88.238738, 40.116823] });
  });

  it('2: 301 US Hwy 45 61863, on a bent block numbered high to low, and the same block under its other name', () => {
    const r = searchAddress(worked, '301 US Hwy 45 61863');
    expect(r).toMatchObject({ streetKey: 'US 45', outcome: 'found', total: 1 });
    expect(at(r.results[0]!)).toEqual([-88.274156, 39.910599]);
    expect(r.results[0]!.extent).toEqual({ kind: 'block', from: [-88.275818, 39.908347], to: [-88.273661, 39.91324], via: [-88.274139, 39.910622] });
    const other = searchAddress(worked, '301 S Chestnut St 61863');
    expect(at(other.results[0]!)).toEqual([-88.274156, 39.910599]);
  });

  it('3: 2701 County Road 1200 North 61822, numbered high to low', () => {
    const r = searchAddress(worked, '2701 County Road 1200 North 61822');
    expect(r).toMatchObject({ streetKey: 'CR 1200 N', match: 'exact', outcome: 'found', total: 1 });
    expect(at(r.results[0]!)).toEqual([-88.28821, 40.054769]);
    expect(r.results[0]!.line).toBe('About 2701 Co Rd 1200 N, 61822');
  });

  it('3, typed as "2701 1200N": the loose key finds it in 61822 and in 61849, nearest first', () => {
    const r = searchAddress(worked, '2701 1200N', { near: [-87.95, 40.05] });
    expect(r).toMatchObject({ streetKey: '1200 N', match: 'loose', outcome: 'found-in-several-zips', total: 2 });
    expect(r.results.map((x) => x.zip)).toEqual(['61849', '61822']);
    expect(at(r.results[1]!)).toEqual([-88.28821, 40.054769]);
    expect(at(r.results[0]!)).toEqual([-87.958223, 40.054804]);
    const far = searchAddress(worked, '2701 1200N', { near: [-88.3, 40.05] });
    expect(far.results.map((x) => x.zip)).toEqual(['61822', '61849']);
    expect(far.results[0]!.distanceM).toBeLessThan(far.results[1]!.distanceM!);
  });
});

describe('finding the street (steps 5 and 6)', () => {
  const idx = indexOf(
    [
      range({ name: 'W Main St', key: 'W MAIN ST', hf: 100, ht: 198 }),
      range({ name: 'E Main St', key: 'E MAIN ST', hf: 100, ht: 198, x0: -88.1, x1: -88.1 }),
      range({ name: 'Main Cross Rd', key: 'MAIN CROSS RD', hf: 100, ht: 198 }),
    ],
    [street({ name: 'W Main St', key: 'W MAIN ST' }), street({ name: 'E Main St', key: 'E MAIN ST', x: -88.1 })],
  );

  it('uses the loose key when the exact key is not there, keeping the keys that agree best', () => {
    const r = searchAddress(idx, '150 Main');
    expect(r.match).toBe('loose');
    expect(r.results.map((x) => x.streetName).sort()).toEqual(['E Main St', 'W Main St']);
    // Two streets in one ZIP code: the headline says so and asks which, never "About here".
    expect(r.outcome).toBe('found');
    expect(r.headline).toBe('2 streets match this address. Which one do you mean?');
    // The same with the ZIP code typed: East Main and West Main are both in it.
    const zipped = searchAddress(idx, '150 Main St 61820');
    expect(zipped.results.map((x) => x.streetName).sort()).toEqual(['E Main St', 'W Main St']);
    expect(zipped.headline).toBe('2 streets match this address. Which one do you mean?');
    const west = searchAddress(idx, '150 West Main');
    expect(west.match).toBe('loose');
    expect(west.results.map((x) => x.streetName)).toEqual(['W Main St']);
  });

  it('drops trailing words (a town typed without a comma) until a street is found', () => {
    const r = searchAddress(idx, '150 W Main St Champaign');
    expect(r).toMatchObject({ match: 'exact', streetKey: 'W MAIN ST', ignoredWords: ['CHAMPAIGN'] });
    expect(r.headline).toBe('About here: “Champaign” was not used. The search goes by street and ZIP code, not by town. Add the ZIP code to look only there.');
  });

  it('says so when no street is found', () => {
    const r = searchAddress(idx, '12 Nowhere Rd');
    expect(r).toMatchObject({ outcome: 'no-street', results: [], total: 0, match: null });
    expect(r.headline).toMatch(/^No street by that name/);
  });

  it('says so when there is no address data at all', () => {
    expect(searchAddress(indexOf([]), '102 N First St').outcome).toBe('no-data');
  });
});

describe('ZIP code (step 7)', () => {
  const a = range({ name: 'Elm St', key: 'ELM ST', hf: 100, ht: 198, zip: '61820' });
  const b = range({ name: 'Elm St', key: 'ELM ST', hf: 100, ht: 198, zip: '61801', x0: -88.0, x1: -88.0 });
  const idx = indexOf([a, b], streetsFor(a, b));

  it('is a hard filter when the street is in it', () => {
    const r = searchAddress(idx, '150 Elm St 61801');
    expect(r).toMatchObject({ outcome: 'found', notInZip: null });
    expect(r.results.map((x) => x.zip)).toEqual(['61801']);
  });

  it('with no ZIP code, gives every place, nearest first', () => {
    const r = searchAddress(idx, '150 Elm St', { near: [-88.0, 40.1] });
    expect(r.outcome).toBe('found-in-several-zips');
    expect(r.results.map((x) => x.zip)).toEqual(['61801', '61820']);
    expect(r.headline).toBe('This address is in 2 places. Pick one, or add the ZIP code:');
  });

  it('when the street is not in it, shows the other places marked as found elsewhere', () => {
    const r = searchAddress(idx, '150 Elm St 61866');
    expect(r).toMatchObject({ outcome: 'found-in-several-zips', notInZip: '61866', total: 2 });
    expect(r.results.every((x) => x.kind === 'found-elsewhere' && x.placement === 'block')).toBe(true);
    expect(r.results[0]!.note).toMatch(/^This street is not in ZIP code 61866\. This is a street with the same name in ZIP code 618\d\d\. This spot is placed/);
    expect(r.headline).toMatch(/^Not found in ZIP code 61866\./);
    const s = searchAddress(idx, 'Elm St 61866');
    expect(s).toMatchObject({ outcome: 'street-only', notInZip: '61866' });
    expect(s.results.every((x) => x.kind === 'found-elsewhere' && x.placement === 'street')).toBe(true);
  });
});

describe('finding the number (step 8)', () => {
  const odd = range({ name: 'Oak St', key: 'OAK ST', hf: 101, ht: 199, par: 'O', x0: -88.2, y0: 40.1, x1: -88.2, y1: 40.101 });
  const even = range({ name: 'Oak St', key: 'OAK ST', hf: 100, ht: 198, par: 'E', x0: -88.2001, y0: 40.1, x1: -88.2001, y1: 40.101 });
  const pre = range({ name: 'Oak St', key: 'OAK ST', hf: 900, ht: 998, par: 'B', pre: 'HA', x0: -88.3, y0: 40.1, x1: -88.3, y1: 40.101 });
  const idx = indexOf([odd, even, pre], streetsFor(odd));

  it('takes parity into account', () => {
    expect(searchAddress(idx, '151 Oak St').results.map((r) => r.position[0])).toEqual([-88.2]);
    expect(searchAddress(idx, '150 Oak St').results.map((r) => r.position[0])).toEqual([-88.2001]);
  });

  it('matches a prefix exactly: HA912 only on the HA range, 912 on none', () => {
    const r = searchAddress(idx, 'HA912 Oak St');
    expect(r.results.map((x) => x.position[0])).toEqual([-88.3]);
    expect(r.results[0]!.line).toBe('About HA912 Oak St, 61820');
    expect(searchAddress(idx, '912 Oak St').outcome).toBe('number-not-listed');
  });

  it('includes both ends of a range, whichever way it runs', () => {
    expect(at(searchAddress(idx, '101 Oak St').results[0]!)).toEqual([-88.2, 40.1]);
    expect(at(searchAddress(idx, '199 Oak St').results[0]!)).toEqual([-88.2, 40.101]);
    expect(searchAddress(idx, '201 Oak St').outcome).toBe('number-not-listed');
  });

  it('places a unit letter or half number at the house number', () => {
    const a = searchAddress(idx, '151A Oak St');
    expect(a.results[0]!.position).toEqual(searchAddress(idx, '151 Oak St').results[0]!.position);
    expect(a.results[0]!.line).toBe('About 151A Oak St, 61820');
    expect(searchAddress(idx, '151 1/2 Oak St').results[0]!.line).toBe('About 151 1/2 Oak St, 61820');
  });

  it('shows the same block under two names once (same spot, same ZIP code), keeping the first in key order', () => {
    const one = range({ name: 'Oak Dr N', key: 'OAK DR N', hf: 100, ht: 198, x0: -88.25, x1: -88.25 });
    const two = { ...one, name: 'N Oak Dr', key: 'N OAK DR' };
    const elsewhere = { ...one, zip: '61821' };
    const r = searchAddress(indexOf([one, two]), '150 Oak');
    expect(r.match).toBe('loose');
    expect(r.total).toBe(1);
    expect(r.results[0]!.streetName).toBe('N Oak Dr');
    // The same spot in another ZIP code is another result.
    expect(searchAddress(indexOf([one, two, elsewhere]), '150 Oak').total).toBe(2);
  });
});

describe('placing it (step 9)', () => {
  const flat = range({ name: 'Ash St', key: 'ASH ST', hf: 100, ht: 100, x0: -88.2, y0: 40.1, x1: -88.1, y1: 40.2 });
  const bent = range({ name: 'Bent Rd', key: 'BENT RD', hf: 100, ht: 200, x0: 0, y0: 0, xm: 1, ym: 0, x1: 1, y1: 1 });
  const down = range({ name: 'Down Rd', key: 'DOWN RD', hf: 200, ht: 100, x0: 0, y0: 0, x1: 1, y1: 0 });
  const idx = indexOf([flat, bent, down]);
  const pos = (t: string) => searchAddress(idx, t).results[0]!.position;

  it('puts a range of one number at its halfway point', () => {
    const p = pos('100 Ash St');
    expect(p[0]).toBeCloseTo(-88.15, 9);
    expect(p[1]).toBeCloseTo(40.15, 9);
  });

  it('on a bent block, goes through the halfway point', () => {
    expect(pos('100 Bent Rd')).toEqual([0, 0]);
    expect(pos('125 Bent Rd')).toEqual([0.5, 0]);
    expect(pos('150 Bent Rd')).toEqual([1, 0]);
    expect(pos('175 Bent Rd')).toEqual([1, 0.5]);
    expect(pos('200 Bent Rd')).toEqual([1, 1]);
  });

  it('on a range numbered high to low, puts the high number at the first point', () => {
    expect(pos('200 Down Rd')).toEqual([0, 0]);
    expect(pos('150 Down Rd')).toEqual([0.5, 0]);
    expect(pos('100 Down Rd')).toEqual([1, 0]);
  });

  it('gives a box that holds the block and the spot', () => {
    expect(searchAddress(idx, '175 Bent Rd').results[0]!.bounds).toEqual([0, 0, 1, 1]);
  });
});

describe('no number, or no range holds it (step 10)', () => {
  const r1 = range({ name: 'Pine St', key: 'PINE ST', hf: 100, ht: 198 });
  const idx = indexOf([r1], [street({ name: 'Pine St', key: 'PINE ST', x: -88.2, y: 40.1005, w: -88.21, s: 40.1, e: -88.19, n: 40.101, lo: 100, hi: 198 })]);

  it('with no number, gives the street point and its extent', () => {
    const r = searchAddress(idx, 'Pine Street');
    expect(r).toMatchObject({ outcome: 'street-only', total: 1, headline: 'Street found:' });
    expect(r.results[0]).toMatchObject({
      kind: 'street-only',
      placement: 'street',
      line: 'Pine St, 61820',
      position: [-88.2, 40.1005],
      extent: { kind: 'street', bounds: [-88.21, 40.1, -88.19, 40.101] },
      numberSpan: [100, 198],
    });
    expect(r.results[0]!.note).toBe('This shows the middle of the street. Add a house number to go to a spot along it.');
  });

  it('with a number in no range, gives the street and says the number is not listed', () => {
    const r = searchAddress(idx, '5000 Pine St');
    expect(r.outcome).toBe('number-not-listed');
    expect(r.results[0]!.note).toBe(
      'Number 5000 is not among the numbers listed for this street, so this shows the middle of the street, not the house. Numbers listed for this street run from 100 to 198.',
    );
    expect(r.headline).toBe('That number is not listed for this street. Showing the street instead:');
  });

  it('caps the list and says how many there were', () => {
    const many = indexOf(
      [],
      Array.from({ length: 15 }, (_, i) => street({ name: 'Elm St', key: 'ELM ST', zip: String(61800 + i), x: -88 - i * 0.01 })),
    );
    const r = searchAddress(many, 'Elm St', { near: [-88, 40.1], limit: 5 });
    expect(r.total).toBe(15);
    expect(r.results.map((x) => x.zip)).toEqual(['61800', '61801', '61802', '61803', '61804']);
    expect(r.headline).toBe('Streets found: Showing the 5 nearest of 15.');
  });
});
