// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Where a house number sits on its block (pipeline/README.md, "The address
// search rule", steps 8 and 9): by even spacing between the block's two
// ends, on two straight pieces through the halfway point on a bent block.
// The arithmetic is written in the same order as place() in
// pipeline/checks/address_lookup.py, so the two give the same numbers.

/** The parts of a range that placement reads. */
export interface PlaceableRange {
  hf: number;
  ht: number;
  par: 'O' | 'E' | 'B';
  pre?: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  xm?: number;
  ym?: number;
}

/** True when the range's parity allows number n (README step 8). */
export function parityFits(par: 'O' | 'E' | 'B', n: number): boolean {
  return par === 'B' || (par === 'O' && n % 2 === 1) || (par === 'E' && n % 2 === 0);
}

/** True when the range holds number n with prefix `prefix`: same prefix, within its ends, parity fits. */
export function rangeHolds(r: PlaceableRange, prefix: string, n: number): boolean {
  return (r.pre ?? '') === prefix && parityFits(r.par, n) && Math.min(r.hf, r.ht) <= n && n <= Math.max(r.hf, r.ht);
}

/**
 * The position of number n on range r, and t, how far along the block it is
 * from the first point (0) to the last (1), whichever way the numbers run.
 */
export function placeOnRange(r: PlaceableRange, n: number): { lng: number; lat: number; t: number } {
  const t = r.hf === r.ht ? 0.5 : (n - r.hf) / (r.ht - r.hf);
  let u: number;
  let sx: number, sy: number, ex: number, ey: number;
  if (r.xm !== undefined && r.ym !== undefined) {
    if (t <= 0.5) {
      [u, sx, sy, ex, ey] = [2 * t, r.x0, r.y0, r.xm, r.ym];
    } else {
      [u, sx, sy, ex, ey] = [2 * t - 1, r.xm, r.ym, r.x1, r.y1];
    }
  } else {
    [u, sx, sy, ex, ey] = [t, r.x0, r.y0, r.x1, r.y1];
  }
  return { lng: sx + (ex - sx) * u, lat: sy + (ey - sy) * u, t };
}
