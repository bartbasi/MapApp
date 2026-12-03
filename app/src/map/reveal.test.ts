// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { revealBoxOffset, revealOffset } from './reveal';

describe('revealOffset', () => {
  it('does nothing when the tapped point is already above the sheet', () => {
    expect(revealOffset(200, 800, 400)).toBe(0);
  });

  it('moves a point under the sheet to the middle of the visible part', () => {
    // 800 tall, sheet covers 500: visible 300, middle 150. Point at 600 moves up by 450.
    expect(revealOffset(600, 800, 500)).toBe(450);
  });

  it('moves a point just above the sheet edge into clear view', () => {
    expect(revealOffset(395, 800, 400)).toBe(195);
  });

  it('does nothing with no sheet room at all', () => {
    expect(revealOffset(500, 800, 800)).toBe(0);
  });

  it('brings a point at the side edge to the middle when nothing is covered', () => {
    // Sideways use: 540 wide, nothing covered. A point 10 px from the right edge moves to the middle.
    expect(revealOffset(530, 540, 0)).toBe(260);
    expect(revealOffset(270, 540, 0)).toBe(0);
  });
});

describe('revealBoxOffset', () => {
  // The folded screen: 344 wide, map 882 tall, a sheet over the bottom 400, top controls 80, button column 70 on the right.
  const clear = { left: 8, top: 80, right: 274, bottom: 482 };

  it('leaves a parcel that is already clear of the sheet', () => {
    expect(revealBoxOffset({ left: 60, top: 150, right: 220, bottom: 400 }, clear, { x: 140, y: 300 })).toEqual([0, 0]);
  });

  it('moves a parcel under the sheet up by just enough', () => {
    // The parcel runs from 300 to 560: 78 px of it under the sheet.
    expect(revealBoxOffset({ left: 60, top: 300, right: 220, bottom: 560 }, clear, { x: 140, y: 420 })).toEqual([0, 78]);
  });

  it('moves a parcel under the button column to the left, and one under the top controls down', () => {
    expect(revealBoxOffset({ left: 150, top: 40, right: 300, bottom: 200 }, clear, { x: 200, y: 100 })).toEqual([26, -40]);
  });

  it('puts the tapped spot of a parcel too tall to fit in the middle of the clear part', () => {
    // A farm 900 px tall: tapped at 700, under the sheet; the middle of the clear part is 281.
    expect(revealBoxOffset({ left: 60, top: 0, right: 220, bottom: 900 }, clear, { x: 140, y: 700 })).toEqual([0, 419]);
    // Tapped near the middle already: no move.
    expect(revealBoxOffset({ left: 60, top: 0, right: 220, bottom: 900 }, clear, { x: 140, y: 300 })).toEqual([0, 0]);
  });

  it('does nothing when there is no clear part', () => {
    expect(revealBoxOffset({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 0, top: 500, right: 300, bottom: 400 }, { x: 5, y: 5 })).toEqual([0, 0]);
  });
});
