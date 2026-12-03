// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Test support, not used by the app: the Python reference's answers, from
// fixtures/address-reference.json (made by fixtures/make_address_fixture.py).

import { fs, localPath } from '../downloads/test-node';

export interface PyResult {
  kind: 'range' | 'street';
  lon: number;
  lat: number;
  name: string;
  zip: string;
  id: number;
  extent?: [number, number, number, number];
  numbers?: [number, number];
  from?: number;
  to?: number;
}

export interface PyLookup {
  input: string;
  number: string | null;
  street: string;
  zip: string | null;
  level: 'exact' | 'loose' | null;
  ignoredWords: string[];
  results: PyResult[];
  outcome: string;
  otherZip?: boolean;
  named: boolean;
}

export interface Fixture {
  archives: string[];
  keys: { in: string; key: string; loose: string }[];
  loose: { in: string; loose: string }[];
  storedKeys: { name: string; key: string }[];
  houses: { in: string; house: [string, number] | null; typed: [string, number] | null }[];
  parses: { in: string; number: [string, number] | null; words: string[]; zip: string | null }[];
  lookups: PyLookup[];
}

let cached: Fixture | undefined;

/** The fixture. Throws when the tests do not run in Node. */
export function loadFixture(): Fixture {
  if (!cached) cached = JSON.parse(fs!.readFileSync(localPath('../search/fixtures/address-reference.json')!, 'utf8')) as Fixture;
  return cached;
}
