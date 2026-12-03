// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every word about a tapped parcel's dimensions: the side labels on the map
// and the dimensions summary in the parcel panel. Lengths are in whole feet
// (the stored outline supports no finer, see parcel-dimensions.ts) and stay
// in feet up to a mile, because a lot or a field is read in feet.

import { formatArea, formatDistance } from '../ui/format';
import { acresText } from './owner-text';
import type { ParcelDimensions } from './parcel-dimensions';
import { SIDES_FOLD_OVER, sideCount, sideList, type SideGroup } from './side-list';

/** Feet up to a mile, then miles. */
const FEET_UP_TO = 5280;

/** The one sentence that says where the numbers come from. */
export const DIMENSIONS_SURVEY_TEXT = 'Measured on the county’s tax map lines, not a legal survey.';

/** Said under the summary when a side is given with "about". */
export const ABOUT_TEXT = 'A length marked about follows a curve or a ragged edge, such as a creek.';

/** A side's label on the map, such as "66 ft" or "about 131 ft". */
export function sideLabel(lengthM: number, about: boolean): string {
  const text = formatDistance(lengthM, { milesFrom: FEET_UP_TO }).imperial;
  return about ? `about ${text}` : text;
}

/** A length in the panel, such as "412 ft (126 m)". */
function lengthText(m: number, about = false): string {
  const t = formatDistance(m, { milesFrom: FEET_UP_TO }).text;
  return about ? `about ${t}` : t;
}

export interface DimensionFact {
  label: string;
  value: string;
}

export type DimensionSummary =
  | { kind: 'pending' }
  | { kind: 'unavailable'; text: string }
  /** sides: every side in words (side-list.ts); facts: the sides' count first, then perimeter, area and acreage. */
  | { kind: 'ready'; facts: DimensionFact[]; sides: SideGroup[]; notes: string[] };

export function dimensionSummary(d: ParcelDimensions | null, countyAcres: number | null, state: 'pending' | 'failed' | 'ready'): DimensionSummary {
  if (state === 'pending') return { kind: 'pending' };
  if (state === 'failed' || !d) return { kind: 'unavailable', text: 'The lines of this parcel could not be measured.' };
  if (!d.complete || d.sides.length === 0) {
    return { kind: 'unavailable', text: 'This parcel is too large, or its lines too broken, to measure whole here.' };
  }
  const n = d.sides.length;
  let sidesText = String(n);
  if (d.parts > 1) sidesText += `, in ${d.parts} separate parts`;
  if (d.holes > 0) sidesText += d.holes === 1 ? ', with 1 hole' : `, with ${d.holes} holes`;
  const byLength = [...d.sides].sort((a, b) => b.lengthM - a.lengthM);
  const longest = byLength[0]!;
  const shortest = byLength[byLength.length - 1]!;
  const facts: DimensionFact[] = [
    { label: 'Sides', value: sidesText },
    { label: 'Perimeter', value: lengthText(d.perimeterM) },
  ];
  const sides = sideList(d, sideLabel);
  // When every side is listed without folding, the longest and shortest are plain to see.
  if (n > 1 && sideCount(sides) > SIDES_FOLD_OVER) {
    facts.push({ label: 'Longest side', value: lengthText(longest.lengthM, longest.about) });
    facts.push({ label: 'Shortest side', value: lengthText(shortest.lengthM, shortest.about) });
  }
  facts.push({ label: 'Area of the lines', value: formatArea(d.areaM2).text });
  facts.push({ label: 'County acreage', value: acresText(countyAcres) });
  const notes = [DIMENSIONS_SURVEY_TEXT];
  if (d.sides.some((s) => s.about)) notes.push(ABOUT_TEXT);
  return { kind: 'ready', facts, sides, notes };
}
