// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every word the app says about flood zones: the legend, the tapped point,
// the whole-parcel sentence and the notice. Each statement is checked
// against the class meanings in pipeline/README.md ("Fields of the flood
// layer"), which quote FEMA's FIRM Database Technical Reference and FEMA's
// flood zone page, and says no more than they do. In particular:
// - "Minimal" is FEMA's word for the risk it mapped, never a promise, and
//   no place is called safe.
// - Unshaded ground is not called low risk: it may be minimal risk or have
//   no FEMA map at all.
// - The app's words for the classes are the same everywhere: "floodway",
//   "high-risk flood zone", "moderate-risk flood zone", "minimal risk",
//   "FEMA's flood map".

import { type FloodClass, type FloodContents, type FloodZone } from '../map/flood';
import { formatDate, formatDistance } from '../ui/format';
import type { FloodAtPoint, ParcelFloodCheck } from './flood-source';
import { MARGIN_M, type ParcelFloodVerdict } from './parcel-flood';

/** FEMA's Flood Map Service Center, where the official map is. */
export const FEMA_MAP_URL = 'https://msc.fema.gov/portal/home';
export const FEMA_MAP_HOST = 'msc.fema.gov';

/** The short name of each class, for the legend and the panel headline. */
export const FLOOD_CLASS_NAMES: Readonly<Record<FloodClass, string>> = {
  floodway: 'Floodway',
  high: 'High risk',
  moderate: 'Moderate risk',
  minimal: 'Minimal risk',
  undetermined: 'Not determined',
  open_water: 'Open water',
  not_mapped: 'Left off the map',
};

/** FEMA's zones of the special flood hazard area, in the order they are named. */
const SFHA_ZONES = ['A', 'AE', 'AH', 'AO', 'AR', 'A99', 'V', 'VE'];

function andList(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** Subtype text compared without dashes, underscores or repeated spaces, as the pipeline does. */
function normSubtype(s: string): string {
  return s.replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
}

const ONE_IN_100 = 'Reached by a flood with a 1 in 100 chance each year.';
const ONE_IN_500 = 'Reached by a flood with a 1 in 500 chance each year.';

/** One legend line. `swatch` is the class drawn, or null for the unshaded line. */
export interface FloodLegendEntry {
  swatch: FloodClass | null;
  name: string;
  /** What it means, then FEMA's term. */
  detail: string;
}

/** The legend: one line per shaded class present, then one line for what is not shaded. */
export function floodLegend(contents: FloodContents): FloodLegendEntry[] {
  const has = (c: FloodClass) => contents.classes.includes(c);
  const out: FloodLegendEntry[] = [];
  if (has('floodway')) {
    out.push({ swatch: 'floodway', name: FLOOD_CLASS_NAMES.floodway, detail: 'The part of the high-risk zone kept clear of building. FEMA: regulatory floodway.' });
  }
  if (has('high')) {
    const zones = SFHA_ZONES.filter((z) => contents.zones.includes(z));
    const fema = zones.length ? `FEMA ${zones.length === 1 ? 'zone' : 'zones'} ${andList(zones)}.` : 'FEMA zones A and V.';
    out.push({ swatch: 'high', name: FLOOD_CLASS_NAMES.high, detail: `${ONE_IN_100} ${fema}` });
  }
  if (has('moderate')) {
    const moderateSubtypes = contents.subtypes.map(normSubtype).filter((s) => s !== 'AREA OF MINIMAL FLOOD HAZARD' && s !== 'FLOODWAY');
    const only500 = contents.exact && moderateSubtypes.length > 0 && moderateSubtypes.every((s) => s.startsWith('0.2 PCT'));
    const what = only500 ? ONE_IN_500 : 'Outside the high-risk zone, but with some flood risk. Tap for FEMA’s reason.';
    out.push({ swatch: 'moderate', name: FLOOD_CLASS_NAMES.moderate, detail: `${what} FEMA zone X, shaded.` });
  }
  if (has('undetermined')) {
    out.push({ swatch: 'undetermined', name: FLOOD_CLASS_NAMES.undetermined, detail: 'Flood risk is possible, but FEMA has not determined it. FEMA zone D.' });
  }
  const unshaded = ['minimal risk on FEMA’s flood map (FEMA zone X, unshaded)'];
  if (has('open_water')) unshaded.push('open water');
  if (has('not_mapped')) unshaded.push('land FEMA’s flood map leaves out');
  unshaded.push('no FEMA flood map at all');
  out.push({ swatch: null, name: 'Not shaded', detail: `${capitalize(orList(unshaded))}. Tap a spot to see which.` });
  return out;
}

function orList(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The short notice shown wherever a flood zone is reported. */
export const FLOOD_NOTICE =
  'This is FEMA’s flood insurance rate map as of the map date shown. Maps change, and FEMA can take a single property out of a zone by a letter this map does not show. A lender decides on flood insurance from the official map. Check it at msc.fema.gov.';

/** Said under the legend. */
export const FLOOD_LEGEND_NOTE = 'Flood zones come from FEMA’s flood insurance rate map. They are not a survey, and a zone line can sit some feet off on the ground.';

/** What a moderate-risk zone means, from its FEMA subtype. */
function moderateMeaning(subtype: string): string {
  const s = normSubtype(subtype);
  if (s.startsWith('0.2 PCT')) return ONE_IN_500;
  if (s === '1 PCT DEPTH LESS THAN 1 FOOT') return 'Reached by a flood with a 1 in 100 chance each year, less than 1 foot deep.';
  if (s === '1 PCT DRAINAGE AREA LESS THAN 1 SQUARE MILE') return 'Reached by a flood with a 1 in 100 chance each year from a stream that drains less than 1 square mile.';
  if (s.startsWith('1 PCT FUTURE CONDITIONS')) return 'Could be reached by a flood with a 1 in 100 chance each year under future conditions FEMA expects.';
  if (s.includes('LEVEE')) return 'Behind a levee that FEMA counts on to lower the flood risk.';
  return 'Outside the high-risk zone, but with some flood risk.';
}

/** The sentences under a tapped zone's headline. */
export function zoneMeaning(z: Pick<FloodZone, 'cls' | 'subtype'>): string[] {
  switch (z.cls) {
    case 'floodway':
      return [ONE_IN_100, 'The floodway is the part of the high-risk zone kept clear of building, so that building does not raise flood levels.', 'Lenders require flood insurance for buildings in the high-risk zone.'];
    case 'high':
      return [ONE_IN_100, 'Lenders require flood insurance for buildings in this zone.'];
    case 'moderate':
      return [moderateMeaning(z.subtype)];
    case 'minimal':
      return ['Above the level a flood with a 1 in 500 chance each year reaches, on FEMA’s flood map.', 'Minimal is FEMA’s word for the risk it mapped. It is not a promise that this land stays dry.'];
    case 'undetermined':
      return ['Flood risk is possible here, but FEMA has not determined it.'];
    case 'open_water':
      return ['Open water on FEMA’s flood map.'];
    case 'not_mapped':
      return ['FEMA’s flood map leaves this place out.', 'No shading does not mean low risk.'];
  }
}

/** FEMA's zone code in the panel, such as "AE, floodway" or "X, shaded". */
export function zoneCodeText(z: Pick<FloodZone, 'cls' | 'zone'>): string {
  const code = z.zone || 'not stated';
  if (z.cls === 'floodway') return `${code}, floodway`;
  if (z.cls === 'moderate') return `${code}, shaded`;
  if (z.cls === 'minimal') return `${code}, unshaded`;
  return code;
}

function lengthUnit(unit: string): string {
  const u = unit.trim().toLowerCase();
  if (u === 'feet' || u === 'foot' || u === 'ft') return 'ft';
  if (u === 'meters' || u === 'meter' || u === 'm') return 'm';
  return u;
}

function numberText(v: number): string {
  return Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

export interface FloodFact {
  label: string;
  value: string;
  /** A short line under the value. */
  note?: string;
}

/** The facts about a tapped zone: its FEMA code, elevation or depth, panel, date and any map revision. */
export function zoneFacts(z: FloodZone): FloodFact[] {
  const facts: FloodFact[] = [{ label: 'FEMA zone', value: zoneCodeText(z) }];
  const unit = lengthUnit(z.unit) || 'ft';
  if (z.bfe !== null) {
    facts.push({
      label: 'Base flood elevation',
      value: `${numberText(z.bfe)} ${unit}${z.datum ? ` (${z.datum})` : ''}`,
      note: 'The level a flood with a 1 in 100 chance each year reaches.',
    });
  } else if (z.cls === 'floodway' || z.cls === 'high') {
    facts.push({ label: 'Base flood elevation', value: 'Not in this map', note: 'It is on FEMA’s map panel. Along a stream it changes from place to place.' });
  }
  if (z.depth !== null) facts.push({ label: 'Flood depth', value: `${numberText(z.depth)} ${unit}` });
  facts.push({ label: 'Map panel', value: z.panel || 'Not stated' });
  facts.push({ label: 'Map date', value: z.effDate ? formatDate(z.effDate) : 'Not stated' });
  if (z.lomr) {
    facts.push({ label: 'Map revision', value: z.lomrDate ? `${z.lomr}, in effect ${formatDate(z.lomrDate)}` : z.lomr, note: 'FEMA changed the map here after the map date by this letter.' });
  }
  return facts;
}

/** The headline and sentences for a tapped point. */
export interface FloodPointText {
  /** The class shown, for the swatch; null when there is no zone. */
  cls: FloodClass | null;
  title: string;
  lines: string[];
  facts: FloodFact[];
  /** Show the notice and the credit: false where no FEMA zone is reported. */
  notice: boolean;
}

export function floodPointText(at: FloodAtPoint): FloodPointText {
  switch (at.kind) {
    case 'zone':
      return { cls: at.zone.cls, title: FLOOD_CLASS_NAMES[at.zone.cls], lines: zoneMeaning(at.zone), facts: zoneFacts(at.zone), notice: true };
    case 'no-map':
      return {
        cls: null,
        title: 'No FEMA flood map',
        lines: ['FEMA has no digital flood map for this place.', 'No shading does not mean low risk. Check msc.fema.gov for other maps of this place.'],
        facts: [],
        notice: false,
      };
    case 'not-installed':
      return { cls: null, title: 'No flood zones here', lines: ['No flood zone data is installed for this place.'], facts: [], notice: false };
    case 'read-error':
      return { cls: null, title: 'Flood zones could not be read', lines: ['The flood zone file could not be read here. It may be damaged.'], facts: [], notice: false };
  }
}

const MARGIN_TEXT = formatDistance(MARGIN_M, { rounding: 'about' }).text;

/** The one sentence about a whole parcel. */
export function parcelVerdictText(v: ParcelFloodVerdict): string {
  switch (v.kind) {
    case 'floodway':
      if (v.extent === 'all') return 'FEMA’s flood map shows all of this parcel in the floodway.';
      return v.highAll
        ? 'FEMA’s flood map shows all of this parcel in a high-risk flood zone, and part of it in the floodway.'
        : 'FEMA’s flood map shows part of this parcel in a high-risk flood zone, and some of that in the floodway.';
    case 'high':
      return v.extent === 'all' ? 'FEMA’s flood map shows all of this parcel in a high-risk flood zone.' : 'FEMA’s flood map shows part of this parcel in a high-risk flood zone.';
    case 'near-high':
      return `A high-risk flood zone on FEMA’s flood map comes within ${MARGIN_TEXT} of this parcel’s lines, too close for these maps to say whether any of the parcel is in it.`;
    case 'unmapped':
      return v.extent === 'all'
        ? 'FEMA has no digital flood map for this parcel.'
        : 'FEMA’s flood map does not cover all of this parcel, so the app cannot say whether any of it is in a high-risk flood zone.';
    case 'clear':
      if (v.moderate === 'all') return 'FEMA’s flood map shows no part of this parcel in a high-risk flood zone, and all of it in a moderate-risk flood zone.';
      if (v.moderate === 'part') return 'FEMA’s flood map shows no part of this parcel in a high-risk flood zone, and part of it in a moderate-risk flood zone.';
      return 'FEMA’s flood map shows no part of this parcel in a high-risk flood zone.';
  }
}

/** Whether the sentence reports a high-risk zone, for its emphasis. */
export function verdictIsHigh(v: ParcelFloodVerdict): boolean {
  return v.kind === 'floodway' || v.kind === 'high';
}

/** The parcel line in the panel, for each state of the check. */
export function parcelCheckText(state: 'pending' | 'failed' | ParcelFloodCheck): string {
  if (state === 'pending') return 'Checking the whole parcel against the flood map.';
  if (state === 'failed') return 'The whole parcel could not be checked against the flood map. The zone given further down is for the tapped spot only.';
  switch (state.kind) {
    case 'done':
      return parcelVerdictText(state.verdict);
    case 'too-large':
      return 'This parcel is too large to check against the flood map here. The zone given further down is for the tapped spot only.';
    case 'read-error':
      return 'The flood zone file could not be read around this parcel. The zone given further down is for the tapped spot only.';
  }
}
