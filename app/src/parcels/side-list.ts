// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every side of a tapped parcel in words, for the parcel panel, so the
// lengths can be read without hunting for labels on the map.
//
// THE RULE
//
// - A side is named by the direction it faces: the direction from the lot
//   out across that side, at right angles to the straight line between its
//   two ends (for a curve, its chord). The direction is one of eight compass
//   words: north, northeast, east and so on, each covering 45 degrees. So the
//   side along a lot's north edge is the "north side" whichever way the lot
//   is turned, as a deed or a person on the ground would say it.
// - Each ring is read clockwise (as seen on a map with north up), starting
//   from the side that faces closest to due north (of several within 5
//   degrees of that, the longest): north side, east side, south side, west
//   side for a plain lot.
// - A curve or a ragged edge is given with "about", as on the map.
// - A parcel in several parts lists each part under "Part 1", "Part 2"; a
//   hole is listed after them, its sides named by the direction they face
//   from inside the hole.
// - Two sides can face the same way (an L-shaped lot has two north sides);
//   they keep the same word, in their order round the lot.

import type { MultiPolygon } from 'geojson';
import { ringSignedAreaM2, type LngLatPair } from '../geo/ground';
import type { ParcelDimensions } from './parcel-dimensions';

export const COMPASS_WORDS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'] as const;
export type CompassWord = (typeof COMPASS_WORDS)[number];

/** The compass word for a direction in degrees clockwise from north. */
export function compassWord(deg: number): CompassWord {
  const d = ((deg % 360) + 360) % 360;
  return COMPASS_WORDS[Math.round(d / 45) % 8]!;
}

/** The direction from a to b in degrees clockwise from north, on a small patch of ground. */
export function bearingDeg(a: LngLatPair, b: LngLatPair): number {
  const k = Math.cos(((a[1] + b[1]) / 2) * (Math.PI / 180));
  const deg = (Math.atan2((b[0] - a[0]) * k, b[1] - a[1]) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export interface SideItem {
  /** "North side", "Southwest side". */
  name: string;
  /** "50 ft", "about 154 ft". */
  length: string;
}

export interface SideGroup {
  /** Null for a parcel in one part with no hole; else "Part 1", "Hole". */
  title: string | null;
  items: SideItem[];
}

/** The sides of every ring, named and ordered by the rule above. */
export function sideList(d: Pick<ParcelDimensions, 'sides'>, label: (lengthM: number, about: boolean) => string): SideGroup[] {
  const rings = new Map<number, ParcelDimensions['sides']>();
  for (const s of d.sides) {
    const list = rings.get(s.ring) ?? [];
    list.push(s);
    rings.set(s.ring, list);
  }
  const parts: SideItem[][] = [];
  const holes: SideItem[][] = [];
  for (const sides of rings.values()) {
    const all = sides.flatMap((s, i) => (i === 0 ? s.points : s.points.slice(1)));
    const ccw = ringSignedAreaM2(all) > 0;
    // Going round counterclockwise the inside is on the left, so a side faces to its right; clockwise, to its left.
    const facing = sides.map((s) => (bearingDeg(s.points[0]!, s.points[s.points.length - 1]!) + (ccw ? 90 : 270)) % 360);
    let order = sides.map((_, i) => i);
    if (ccw) order.reverse();
    // Start from the side facing closest to due north; of sides within 5 degrees of that, the longest (a lot's main north side, not a notch).
    const off = (deg: number) => Math.min(deg, 360 - deg);
    const best = Math.min(...facing.map(off));
    let start = -1;
    order.forEach((i, k) => {
      if (off(facing[i]!) > best + 5) return;
      if (start < 0 || sides[i]!.lengthM > sides[order[start]!]!.lengthM) start = k;
    });
    order = [...order.slice(start), ...order.slice(0, start)];
    const items = order.map((i) => {
      const word = compassWord(facing[i]!);
      return { name: `${word.charAt(0).toUpperCase()}${word.slice(1)} side`, length: label(sides[i]!.lengthM, sides[i]!.about) };
    });
    (isHole(sides) ? holes : parts).push(items);
  }
  const groups: SideGroup[] = [];
  const several = parts.length + holes.length > 1;
  parts.forEach((items, i) => groups.push({ title: several ? (parts.length > 1 ? `Part ${i + 1}` : 'Outer edge') : null, items }));
  holes.forEach((items, i) => groups.push({ title: holes.length > 1 ? `Hole ${i + 1}` : 'Hole', items }));
  return groups;
}

function isHole(sides: ParcelDimensions['sides']): boolean {
  return sides[0]?.hole === true;
}

/** How many sides in all. */
export function sideCount(groups: readonly SideGroup[]): number {
  return groups.reduce((n, g) => n + g.items.length, 0);
}

/** A list longer than this shows its first SIDES_SHOWN sides and a "Show all sides" button. */
export const SIDES_FOLD_OVER = 8;
export const SIDES_SHOWN = 6;

/** True when a point lies inside the parcel's fill (holes excluded). */
export function insideFill(fill: MultiPolygon, p: LngLatPair): boolean {
  let inside = false;
  for (const poly of fill.coordinates) {
    for (const ring of poly) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i]!;
        const b = ring[j]!;
        if (a[1]! > p[1] !== b[1]! > p[1] && p[0] < ((b[0]! - a[0]!) * (p[1] - a[1]!)) / (b[1]! - a[1]!) + a[0]!) inside = !inside;
      }
    }
  }
  return inside;
}

/** Said in the panel only when the position marker is on the tapped lot, where the map leaves out the lengths near it (D26). */
export const MARKER_ON_LOT_TEXT = 'You are on this lot, so the map leaves out the lengths near your position marker. They are all listed here.';
