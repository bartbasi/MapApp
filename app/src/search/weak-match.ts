// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A guard the screens put over the search's answer. The search rule
// (pipeline/README.md, step 6) drops typed words from the end until a street
// is found, so a town typed without a comma is passed over. With a misspelt
// street it can drop the street's own name and keep only a direction or a
// street type: "214 N Frnklin St" keeps "N", which finds a street keyed N
// ("N North St") in another town. That is not the street the user meant, and
// showing it as found would be wrong. So an answer that rests on nothing but
// directions, street types and road designators, after typed words were left
// out, is shown as "no street by that name".
//
// The search itself (address-search.ts) is left as the contract gives it, so
// it still agrees with the reference lookup word for word.

import { DIRECTION_ABBR, PRETYPES, TYPES } from './address-key';
import type { AddressSearchResponse } from './address-search';
import { searchHeadline } from './wording';

const EMPTY_WORDS: ReadonlySet<string> = new Set([...DIRECTION_ABBR, ...TYPES, ...PRETYPES.flat()]);

/** The street was found from words that name no street: only directions, types and designators, with typed words left out. */
export function isWeakMatch(r: AddressSearchResponse): boolean {
  if (r.ignoredWords.length === 0 || !r.streetKey) return false;
  return r.streetKey.split(' ').filter(Boolean).every((w) => EMPTY_WORDS.has(w));
}

/** The answer as the screens show it: a weak match becomes "no street by that name". */
export function withoutWeakMatch(r: AddressSearchResponse): AddressSearchResponse {
  if (!isWeakMatch(r)) return r;
  return {
    ...r,
    outcome: 'no-street',
    match: null,
    streetKey: '',
    notInZip: null,
    results: [],
    total: 0,
    headline: searchHeadline({ outcome: 'no-street', notInZip: null, total: 0, shown: 0, ignoredWords: [], streets: 0, zipTyped: r.parsed.zip !== null }),
  };
}
