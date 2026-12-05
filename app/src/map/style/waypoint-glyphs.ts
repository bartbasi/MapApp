// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The small picture inside a waypoint's pin, one per type, drawn here once
// as a few simple parts on a 24 by 24 grid. The map draws them pixel by pixel
// (images.ts) and the screens draw the same parts as SVG (WaypointPin.svelte),
// so a pin in a list looks like the pin on the map.
//
// - Corner or marker: the corner of a lot, with a dot where the pin is.
// - Trail camera: a box with a lens.
// - Tree stand: a ladder up to a platform.
// - Parking: the letter P.
// - Animal sighting: a paw print.
// - Other: a dot.

import type { WaypointType } from '../../waypoints/waypoint';

type Pt = readonly [number, number];

/**
 * One part of a glyph. Widths and radii are in grid units.
 * An arc runs clockwise on the screen from `from` to `to`, in degrees, with 0
 * pointing right and 90 pointing down.
 */
export type GlyphPart =
  | { readonly k: 'seg'; readonly a: Pt; readonly b: Pt; readonly w: number }
  | { readonly k: 'disc'; readonly c: Pt; readonly r: number }
  | { readonly k: 'ring'; readonly c: Pt; readonly r: number; readonly w: number }
  | { readonly k: 'arc'; readonly c: Pt; readonly r: number; readonly from: number; readonly to: number; readonly w: number };

export const GLYPH_GRID = 24;

const seg = (a: Pt, b: Pt, w: number): GlyphPart => ({ k: 'seg', a, b, w });
const disc = (c: Pt, r: number): GlyphPart => ({ k: 'disc', c, r });
const ring = (c: Pt, r: number, w: number): GlyphPart => ({ k: 'ring', c, r, w });
const arc = (c: Pt, r: number, from: number, to: number, w: number): GlyphPart => ({ k: 'arc', c, r, from, to, w });

export const WAYPOINT_GLYPHS: Readonly<Record<WaypointType, readonly GlyphPart[]>> = {
  corner: [seg([7.5, 5], [7.5, 16.5], 2.8), seg([7.5, 16.5], [19, 16.5], 2.8), disc([7.5, 16.5], 3.4)],
  'trail-camera': [
    seg([4.8, 8.2], [19.2, 8.2], 2.4),
    seg([19.2, 8.2], [19.2, 17.8], 2.4),
    seg([19.2, 17.8], [4.8, 17.8], 2.4),
    seg([4.8, 17.8], [4.8, 8.2], 2.4),
    ring([12, 13], 2.6, 2.4),
    seg([9.5, 5.6], [14.5, 5.6], 2.4),
  ],
  'tree-stand': [
    seg([5, 6], [19, 6], 2.8),
    seg([8.6, 6], [8.6, 20], 2.4),
    seg([15.4, 6], [15.4, 20], 2.4),
    seg([8.6, 10.8], [15.4, 10.8], 2.2),
    seg([8.6, 15.4], [15.4, 15.4], 2.2),
  ],
  parking: [seg([8.2, 19.5], [8.2, 4.5], 3), seg([8.2, 4.5], [12, 4.5], 3), arc([12, 8.8], 4.3, -90, 90, 3), seg([8.2, 13.1], [12, 13.1], 3)],
  sighting: [disc([12, 15.4], 4), disc([6.4, 10.3], 2.1), disc([9.8, 6.5], 2.1), disc([14.2, 6.5], 2.1), disc([17.6, 10.3], 2.1)],
  custom: [disc([12, 12], 4.2)],
};

/** The end points of an arc, for drawing it as an SVG path. */
export function arcEnds(p: { c: Pt; r: number; from: number; to: number }): [Pt, Pt] {
  const at = (deg: number): Pt => [p.c[0] + p.r * Math.cos((deg * Math.PI) / 180), p.c[1] + p.r * Math.sin((deg * Math.PI) / 180)];
  return [at(p.from), at(p.to)];
}

/** How far a point is outside a glyph part's ink, in grid units: negative inside. */
export function partDistance(p: GlyphPart, x: number, y: number): number {
  switch (p.k) {
    case 'seg': {
      const [ax, ay] = p.a;
      const [bx, by] = p.b;
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
      return Math.hypot(x - (ax + t * dx), y - (ay + t * dy)) - p.w / 2;
    }
    case 'disc':
      return Math.hypot(x - p.c[0], y - p.c[1]) - p.r;
    case 'ring':
      return Math.abs(Math.hypot(x - p.c[0], y - p.c[1]) - p.r) - p.w / 2;
    case 'arc': {
      const deg = (Math.atan2(y - p.c[1], x - p.c[0]) * 180) / Math.PI;
      const span = (((p.to - p.from) % 360) + 360) % 360 || 360;
      const into = (((deg - p.from) % 360) + 360) % 360;
      if (into <= span) return Math.abs(Math.hypot(x - p.c[0], y - p.c[1]) - p.r) - p.w / 2;
      const [s, e] = arcEnds(p);
      return Math.min(Math.hypot(x - s[0], y - s[1]), Math.hypot(x - e[0], y - e[1])) - p.w / 2;
    }
  }
}

/** How far a point is outside a whole glyph, in grid units. */
export function glyphDistance(parts: readonly GlyphPart[], x: number, y: number): number {
  let d = Infinity;
  for (const p of parts) d = Math.min(d, partDistance(p, x, y));
  return d;
}
