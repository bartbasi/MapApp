// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { clearTop, fitPaddingY, pointOffsetY, SMALL_CARD_PX } from './show-place';

describe('where a shown place goes on the map', () => {
  it('starts the clear part under the top controls and the small card', () => {
    expect(clearTop(44)).toBe(44 + SMALL_CARD_PX);
    expect(clearTop(0)).toBe(SMALL_CARD_PX);
    expect(clearTop(-5)).toBe(SMALL_CARD_PX);
  });

  it('pads a fit clear of the small card at the top and of a sheet at the bottom', () => {
    // The folded screen of the two-hour run: a map 755 px tall, the sheet over its lower 395 px.
    const p = fitPaddingY(755, 44, 395);
    expect(p.top).toBe(44 + SMALL_CARD_PX + 16);
    expect(p.bottom).toBe(395 + 16);
    // The full card on that screen ended 201 px from the top; the small one ends at 102, and the fit starts below it.
    expect(p.top).toBeGreaterThan(44 + SMALL_CARD_PX);
  });

  it('never pads less than 60 at the top on an open map', () => {
    expect(fitPaddingY(700, 0, 0)).toEqual({ top: SMALL_CARD_PX + 16, bottom: 16 });
    expect(SMALL_CARD_PX + 16).toBeGreaterThanOrEqual(60);
  });

  it('gives up top padding before it leaves no room at all', () => {
    // 300 tall, 180 covered: 300 - 118 - 196 leaves nothing, so the top gives way down to 80 px of room.
    const p = fitPaddingY(300, 44, 180);
    expect(300 - p.top - p.bottom).toBe(80);
    // And never under 16.
    expect(fitPaddingY(200, 44, 180).top).toBe(16);
  });

  it('puts a shown point in the middle of the clear part', () => {
    const mapHeight = 755;
    const top = clearTop(44);
    const covered = 395;
    const y = mapHeight / 2 + pointOffsetY(mapHeight, 44, covered);
    expect(y).toBe((top + (mapHeight - covered)) / 2);
    // With nothing covering the bottom the point sits a little below the middle, under the small card.
    expect(pointOffsetY(700, 44, 0)).toBe(top / 2);
  });

  it('falls back to the middle of what the bottom leaves when the clear part is very short', () => {
    expect(pointOffsetY(400, 44, 250)).toBe(-125);
  });
});
