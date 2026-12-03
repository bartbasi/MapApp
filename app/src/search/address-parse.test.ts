// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Typed addresses are split as parse() in pipeline/checks/address_lookup.py
// splits them, on every case of the fixture, and per README step 2.

import { describe, expect, it } from 'vitest';
import { parseAddress } from './address-parse';
import { loadFixture } from './test-fixture';

const fixture = loadFixture();

describe('parseAddress: agreement with the Python reference', () => {
  it(`splits all ${fixture.parses.length} typed addresses the same way`, () => {
    const wrong = fixture.parses
      .map((c) => {
        const p = parseAddress(c.in);
        return { c, got: { number: p.house ? [p.house.prefix, p.house.number] : null, words: p.words, zip: p.zip } };
      })
      .filter(({ c, got }) => JSON.stringify(got) !== JSON.stringify({ number: c.number, words: c.words, zip: c.zip }));
    expect(wrong).toEqual([]);
    expect(fixture.parses.length).toBeGreaterThan(300);
  });
});

describe('parseAddress: README step 2', () => {
  it('takes the ZIP code after a comma and ignores town and state', () => {
    const p = parseAddress('102 N Neil St, Champaign, IL 61820');
    expect(p).toMatchObject({ house: { prefix: '', number: 102 }, houseText: '102', words: ['N', 'NEIL', 'ST'], zip: '61820' });
  });

  it('with no comma, takes a ZIP code at the end and drops IL, keeping a town name', () => {
    expect(parseAddress('400 S Vine St Urbana IL 61801')).toMatchObject({ words: ['S', 'VINE', 'ST', 'URBANA'], zip: '61801' });
    expect(parseAddress('100 Main St 61820-1234').zip).toBe('61820');
    expect(parseAddress('100 Main St Illinois').words).toEqual(['MAIN', 'ST']);
  });

  it('drops a unit and a half number', () => {
    expect(parseAddress('12 Elm St Apt 4').words).toEqual(['ELM', 'ST']);
    expect(parseAddress('12 Elm St # 4').words).toEqual(['ELM', 'ST']);
    const half = parseAddress('103 1 / 2 East Lincoln Street');
    expect(half).toMatchObject({ house: { prefix: '', number: 103 }, houseText: '103 1/2', words: ['EAST', 'LINCOLN', 'STREET'] });
    expect(parseAddress('123A Main St')).toMatchObject({ house: { prefix: '', number: 123 }, houseText: '123A' });
  });

  it('reads prefixed numbers', () => {
    expect(parseAddress('HA912 Main St').house).toEqual({ prefix: 'HA', number: 912 });
    expect(parseAddress('1001-05 Main St').house).toEqual({ prefix: '1001-', number: 5 });
  });

  it('reads "2400 N" as a street, not a number on a street called N', () => {
    expect(parseAddress('2400 N')).toMatchObject({ house: null, words: ['2400', 'N'] });
    expect(parseAddress('2701 1200N').house).toEqual({ prefix: '', number: 2701 });
  });

  it('gives no number when nothing follows it', () => {
    expect(parseAddress('61820')).toMatchObject({ house: null, words: ['61820'], zip: null });
    expect(parseAddress('')).toMatchObject({ house: null, words: [], zip: null });
  });
});
