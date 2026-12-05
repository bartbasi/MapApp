// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Wind directions as the sixteen points of the compass. A wind is always
// named for where it blows FROM: a north wind comes out of the north.
//
// The circle is cut into sixteen sectors of 22.5 degrees, each centered on
// its point: north is from 348.75 through 0 to 11.25 degrees. A direction
// exactly on the line between two sectors belongs to the one clockwise of
// it (11.25 is north-north-east), and 360 is the same as 0.

export const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'] as const;
export type CompassPoint = (typeof POINTS)[number];

/** A sector's number: 0 is north, 4 east, 8 south, 12 west. */
export type Sector = number;

export const SECTOR_COUNT = 16;
export const SECTOR_DEG = 360 / SECTOR_COUNT;

const WORDS: Record<CompassPoint, string> = {
  N: 'north',
  NNE: 'north-north-east',
  NE: 'north-east',
  ENE: 'east-north-east',
  E: 'east',
  ESE: 'east-south-east',
  SE: 'south-east',
  SSE: 'south-south-east',
  S: 'south',
  SSW: 'south-south-west',
  SW: 'south-west',
  WSW: 'west-south-west',
  W: 'west',
  WNW: 'west-north-west',
  NW: 'north-west',
  NNW: 'north-north-west',
};

/** Degrees brought into 0 up to (not including) 360, whatever was given: -10 is 350, 370 is 10, 360 is 0. */
export function normalizeDeg(deg: number): number {
  const d = deg % 360;
  return d < 0 ? d + 360 : d === 360 ? 0 : d;
}

/** The sector a direction in degrees falls in; null when it is not a number. */
export function sectorOf(deg: number | null | undefined): Sector | null {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return null;
  return Math.floor((normalizeDeg(deg) + SECTOR_DEG / 2) / SECTOR_DEG) % SECTOR_COUNT;
}

/** A sector's point, as letters: "NNW". */
export function pointOf(sector: Sector): CompassPoint {
  return POINTS[((Math.trunc(sector) % SECTOR_COUNT) + SECTOR_COUNT) % SECTOR_COUNT] as CompassPoint;
}

/** A sector's point, in words: "north-north-west". */
export function pointWords(sector: Sector): string {
  return WORDS[pointOf(sector)];
}

/** The middle of a sector, in degrees. */
export function sectorCenterDeg(sector: Sector): number {
  return normalizeDeg(sector * SECTOR_DEG);
}

/** True for a whole number from 0 to 15. */
export function isSector(v: unknown): v is Sector {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < SECTOR_COUNT;
}

/** Sectors as a set should be kept: each once, in order round the compass from north. */
export function tidySectors(sectors: readonly unknown[]): Sector[] {
  return [...new Set(sectors.filter(isSector))].sort((a, b) => a - b);
}

/**
 * The sectors as runs round the compass, for saying them in words: north,
 * north-north-east and north-north-west are one run from NNW to NNE, not
 * two. Each run is [first, last] going clockwise; a full circle is [0, 15].
 */
export function sectorRuns(sectors: readonly Sector[]): Array<[Sector, Sector]> {
  const set = new Set(tidySectors(sectors));
  if (set.size === 0) return [];
  if (set.size === SECTOR_COUNT) return [[0, SECTOR_COUNT - 1]];
  const runs: Array<[Sector, Sector]> = [];
  // Start just after a gap, so a run that passes north is not cut in two.
  let start = 0;
  while (set.has(start)) start++;
  for (let i = 1; i <= SECTOR_COUNT; i++) {
    const s = (start + i) % SECTOR_COUNT;
    if (!set.has(s)) continue;
    const prev = (s + SECTOR_COUNT - 1) % SECTOR_COUNT;
    const last = runs[runs.length - 1];
    if (last && last[1] === prev) last[1] = s;
    else runs.push([s, s]);
  }
  return runs;
}
