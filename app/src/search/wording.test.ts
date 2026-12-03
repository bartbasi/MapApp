// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The address search's words for the screens: honest about even spacing,
// never claiming a lot, and free of words about how the data is stored.

import { describe, expect, it } from 'vitest';
import {
  EVEN_SPACING_NOTE,
  MARK_LEGEND,
  RECENT_CLEAR,
  RECENT_TITLE,
  SEARCH_FAILED,
  SEARCH_HINT,
  SEARCH_TITLE,
  TAP_A_LOT_NOTE,
  NEAREST_FIRST,
  addressPlacesText,
  awayText,
  fromMiddleText,
  markLabel,
  notUsedText,
  numberSpanText,
  preparingText,
  recentKeptText,
  resultLine,
  resultNote,
  searchHeadline,
  type SearchOutcome,
} from './wording';

/** Words the user should never see here (how the data is stored or worked out), and the em dash. */
const FORBIDDEN = /tile|archive|zoom|index|interpolat|census|geocod|—/i;

function everySentence(): string[] {
  const out = [EVEN_SPACING_NOTE, numberSpanText(100, 198), numberSpanText(5, 5), preparingText(0, 0), preparingText(3, 10)];
  out.push(SEARCH_TITLE, SEARCH_HINT, SEARCH_FAILED, TAP_A_LOT_NOTE, RECENT_TITLE, RECENT_CLEAR, recentKeptText(true), recentKeptText(false));
  out.push(...Object.values(MARK_LEGEND), markLabel('block', '102', 'N 1st St'), markLabel('street', '', 'N 1st St'), fromMiddleText('4.1 mi'), NEAREST_FIRST, awayText('4.1 mi'));
  out.push(addressPlacesText(['Macon County']), addressPlacesText(['Champaign County', 'Macon County']));
  for (const placement of ['block', 'street'] as const) {
    for (const houseText of ['', '5000']) {
      for (const notInZip of [null, '61866']) out.push(resultNote({ placement, houseText, notInZip, zip: '61820', lo: 100, hi: 198 }));
    }
  }
  const outcomes: SearchOutcome[] = ['no-data', 'no-street', 'found', 'found-in-several-zips', 'street-only', 'number-not-listed'];
  for (const outcome of outcomes) {
    for (const notInZip of [null, '61866']) {
      for (const total of [0, 1, 12]) {
        for (const streets of [1, 2]) out.push(searchHeadline({ outcome, notInZip, total, shown: Math.min(total, 10), ignoredWords: ['URBANA'], streets, zipTyped: streets === 2 }));
      }
    }
  }
  return out;
}

describe('address search wording', () => {
  it('says the spot is placed by even spacing, can be off by a house or several, and marks no lot', () => {
    expect(EVEN_SPACING_NOTE).toContain('spacing the house numbers evenly along the block');
    expect(EVEN_SPACING_NOTE).toContain('off by a house or several');
    expect(EVEN_SPACING_NOTE).toContain('does not mark which lot has this address');
  });

  it('never names the storage or the method, and uses no em dash', () => {
    for (const s of everySentence()) expect(s, s).not.toMatch(FORBIDDEN);
  });

  it('says "About" only for a spot placed by its number', () => {
    expect(resultLine('block', '102', 'N 1st St', '61820')).toBe('About 102 N 1st St, 61820');
    expect(resultLine('street', '102', 'N 1st St', '61820')).toBe('N 1st St, 61820');
  });

  it('gives the listed numbers when a typed number is not among them', () => {
    expect(resultNote({ placement: 'street', houseText: '5000', notInZip: null, zip: '61820', lo: 100, hi: 198 })).toBe(
      'Number 5000 is not among the numbers listed for this street, so this shows the middle of the street, not the house. Numbers listed for this street run from 100 to 198.',
    );
    expect(numberSpanText(undefined, undefined)).toBe('');
  });

  it('says when a result is outside the typed ZIP code', () => {
    expect(resultNote({ placement: 'block', houseText: '1', notInZip: '61866', zip: '61820' })).toBe(
      `This street is not in ZIP code 61866. This is a street with the same name in ZIP code 61820. ${EVEN_SPACING_NOTE}`,
    );
  });

  it('labels the mark on the map as approximate, or as the whole street', () => {
    expect(markLabel('block', '102', 'N 1st St')).toBe('About 102 N 1st St');
    expect(markLabel('block', '', 'N 1st St')).toBe('N 1st St, whole street');
    expect(markLabel('street', '5000', 'N 1st St')).toBe('N 1st St, whole street');
  });

  it('says a typed town was not used, what the search goes by, and what to do', () => {
    expect(notUsedText([])).toBe('');
    expect(notUsedText(['TOLONO'])).toBe('“Tolono” was not used. The search goes by street and ZIP code, not by town. Add the ZIP code to look only there.');
    // With a ZIP code typed, there is nothing more to add.
    expect(notUsedText(['TOLONO'], true)).toBe('“Tolono” was not used. The search goes by street and ZIP code, not by town.');
    expect(notUsedText(['SAVOY', 'IL'])).toMatch(/^“Savoy IL” was not used\./);
    expect(searchHeadline({ outcome: 'found', notInZip: null, total: 1, shown: 1, ignoredWords: ['CHAMPAIGN'], streets: 1, zipTyped: false })).toBe(
      'About here: “Champaign” was not used. The search goes by street and ZIP code, not by town. Add the ZIP code to look only there.',
    );
  });

  it('says when several streets match one address, and asks which', () => {
    expect(searchHeadline({ outcome: 'found', notInZip: null, total: 2, shown: 2, ignoredWords: [], streets: 2, zipTyped: true })).toBe('2 streets match this address. Which one do you mean?');
    expect(searchHeadline({ outcome: 'found', notInZip: null, total: 2, shown: 2, ignoredWords: [], streets: 1, zipTyped: true })).toBe('About here:');
    expect(searchHeadline({ outcome: 'number-not-listed', notInZip: null, total: 2, shown: 2, ignoredWords: [], streets: 2, zipTyped: true })).toBe(
      'That number is not listed for these 2 streets. Showing the streets instead. Which one do you mean?',
    );
  });

  it('names the counties whose addresses are on the phone', () => {
    expect(addressPlacesText([])).toBe('');
    expect(addressPlacesText(['Macon County'])).toBe('Addresses on this phone: Macon County.');
    expect(addressPlacesText(['A County', 'B County', 'C County'])).toBe('Addresses on this phone: A County, B County and C County.');
  });

  it('shows progress as a percentage', () => {
    expect(preparingText(0, 0)).toBe('Getting addresses ready...');
    expect(preparingText(53, 106)).toBe('Getting addresses ready: 50%');
  });
});
