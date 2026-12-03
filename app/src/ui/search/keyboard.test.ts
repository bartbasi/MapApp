// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { PageHeights, keyboardLikelyUp, keyboardOverlap } from './keyboard';

describe('the on-screen keyboard, as the page sees it', () => {
  it('measures a keyboard drawn over the page', () => {
    expect(keyboardOverlap(882, 441, 0)).toBe(441);
    expect(keyboardOverlap(882, 882, 0)).toBe(0);
    expect(keyboardOverlap(882, 800, 100)).toBe(0);
  });

  it('is up only while the box has the focus and the page or its visible part is much shorter', () => {
    const folded = { focused: true, height: 882, tallest: 882, overlap: 0 };
    expect(keyboardLikelyUp(folded)).toBe(false);
    expect(keyboardLikelyUp({ ...folded, height: 441 })).toBe(true);
    expect(keyboardLikelyUp({ ...folded, overlap: 400 })).toBe(true);
    expect(keyboardLikelyUp({ ...folded, height: 441, focused: false })).toBe(false);
    // A small change, such as the address bar of a browser, is not a keyboard.
    expect(keyboardLikelyUp({ ...folded, height: 830 })).toBe(false);
  });

  it('starts again at each new width, so a fold or unfold is not taken for a keyboard', () => {
    const h = new PageHeights();
    expect(h.see(344, 882)).toBe(882);
    expect(h.see(344, 441)).toBe(882);
    // Unfolded: a new width, and a shorter screen than the folded one.
    expect(h.see(736, 613)).toBe(613);
    expect(keyboardLikelyUp({ focused: true, height: 613, tallest: h.see(736, 613), overlap: 0 })).toBe(false);
    expect(keyboardLikelyUp({ focused: true, height: 330, tallest: h.see(736, 330), overlap: 0 })).toBe(true);
  });
});
