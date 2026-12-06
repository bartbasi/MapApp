// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Where on the map a place the user asked to see is put ("Show on the map"
// for a track or a waypoint): in the part of the map that nothing covers.
//
// At the top that part starts under the top controls and under the small
// form of the card that offers a download. The card is kept in its small
// form while a shown place is on screen (App.svelte, placeShown), and its
// room is kept whether or not the card shows at the moment: the card comes
// and goes with the place and the zoom the map ends at, which is not known
// before the move. On the emulator a card that grew after the move covered
// the top edge of a track just shown.

/** The gap under the top controls and the height of the small card. */
export const SMALL_CARD_PX = 10 + 48;

/** The least height of clear map a fit keeps, at the cost of going under the top controls. */
const MIN_ROOM_PX = 80;

/** Where the clear part of the map starts, from the map's top, given the bottom of the top controls (0 when none show). */
export function clearTop(topControlsBottom: number): number {
  return Math.max(0, topControlsBottom) + SMALL_CARD_PX;
}

/** The top and bottom padding for fitting an area into the clear part of a map of this height, with this much of its bottom covered. */
export function fitPaddingY(mapHeight: number, topControlsBottom: number, coveredBottom: number): { top: number; bottom: number } {
  let top = Math.max(60, clearTop(topControlsBottom) + 16);
  const bottom = Math.max(0, coveredBottom) + 16;
  // With almost no clear part left (a tall sheet), the area may go under the top controls rather than not show.
  const room = mapHeight - top - bottom;
  if (room < MIN_ROOM_PX) top = Math.max(16, top - (MIN_ROOM_PX - room));
  return { top, bottom };
}

/**
 * How far below the map's middle a shown point goes, in pixels (negative is
 * above): the middle of the clear part. Where the clear part is too short
 * for a pin and its name, the middle of what the bottom leaves.
 */
export function pointOffsetY(mapHeight: number, topControlsBottom: number, coveredBottom: number): number {
  const covered = Math.max(0, coveredBottom);
  const top = clearTop(topControlsBottom);
  if (mapHeight - covered - top < 120) return -covered / 2;
  return (top - covered) / 2;
}
