// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Keeping a tapped spot in view when a panel opens: a bottom sheet over the
// map, or a side panel that makes the map narrower.

/**
 * How far to move the map up so a point covered by a bottom sheet comes into
 * view: the pixels to pan by, or 0 when the point is already well inside the
 * visible part. The point then sits in the middle of the part above the sheet.
 * The same sum works sideways: pass the x position, the width and 0 covered.
 */
export function revealOffset(pointY: number, viewHeight: number, coveredBottom: number): number {
  const visible = Math.max(0, viewHeight - coveredBottom);
  if (visible === 0) return 0;
  const margin = Math.min(64, visible / 4);
  if (pointY >= margin && pointY <= visible - margin) return 0;
  return Math.round(pointY - visible / 2);
}

/** A box on the screen, in pixels from the map's top left corner. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * How far to pan the map so a box (a tapped parcel's outline) sits inside the
 * clear part of the map (above a bottom sheet, below the top controls, left
 * of the button column). Only a pan, never a zoom: the user chose the zoom.
 * Along each axis where the box fits, the smallest move that brings it all
 * inside; where it does not fit, the tapped point goes to the middle of the
 * clear part unless it is near there already, so the parcel fills the view.
 * [0, 0] when nothing needs to move. The result is for panBy: a positive x
 * moves the view right, so the map moves left.
 */
export function revealBoxOffset(box: ScreenBox, clear: ScreenBox, tapped: { x: number; y: number }): [number, number] {
  const axis = (lo: number, hi: number, min: number, max: number, at: number): number => {
    if (hi <= lo) return 0;
    if (max - min > hi - lo) {
      const mid = (lo + hi) / 2;
      return Math.abs(at - mid) <= (hi - lo) / 4 ? 0 : Math.round(at - mid);
    }
    if (min < lo) return Math.round(min - lo);
    if (max > hi) return Math.round(max - hi);
    return 0;
  };
  return [axis(clear.left, clear.right, box.left, box.right, tapped.x), axis(clear.top, clear.bottom, box.top, box.bottom, tapped.y)];
}
