// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { FLOOD_CLASSES, floodContentsFromTilestats, mergeFloodContents, readFloodZone, type FloodContents, type FloodZone } from '../map/flood';
import { FLOOD_CLASS_NAMES, FLOOD_LEGEND_NOTE, FLOOD_NOTICE, floodLegend, floodPointText, parcelCheckText, parcelVerdictText, zoneFacts, zoneMeaning } from './flood-text';
import type { ParcelFloodVerdict } from './parcel-flood';

const zone = (over: Partial<FloodZone>): FloodZone => ({
  cls: 'high',
  zone: 'AE',
  subtype: '',
  bfe: null,
  depth: null,
  unit: '',
  datum: '',
  panel: '17115C0310D',
  effDate: '2011-06-16',
  lomr: '',
  lomrDate: '',
  ...over,
});

const macon: FloodContents = {
  classes: ['floodway', 'high', 'moderate', 'minimal'],
  zones: ['A', 'AE', 'X'],
  subtypes: ['0.2 PCT ANNUAL CHANCE FLOOD HAZARD', 'AREA OF MINIMAL FLOOD HAZARD', 'FLOODWAY'],
  exact: true,
};

const VERDICTS: ParcelFloodVerdict[] = [
  { kind: 'floodway', extent: 'part', highAll: false },
  { kind: 'floodway', extent: 'part', highAll: true },
  { kind: 'floodway', extent: 'all', highAll: true },
  { kind: 'high', extent: 'part' },
  { kind: 'high', extent: 'all' },
  { kind: 'near-high' },
  { kind: 'unmapped', extent: 'part' },
  { kind: 'unmapped', extent: 'all' },
  { kind: 'clear', moderate: null },
  { kind: 'clear', moderate: 'part' },
  { kind: 'clear', moderate: 'all' },
];

/** Every string the module can produce, for the checks on wording. */
function everyText(): string[] {
  const out = [FLOOD_NOTICE, FLOOD_LEGEND_NOTE, ...Object.values(FLOOD_CLASS_NAMES)];
  for (const e of floodLegend(macon)) out.push(e.name, e.detail);
  for (const e of floodLegend({ classes: [...FLOOD_CLASSES], zones: [], subtypes: [], exact: false })) out.push(e.name, e.detail);
  for (const cls of FLOOD_CLASSES) out.push(...zoneMeaning({ cls, subtype: '' }));
  for (const v of VERDICTS) out.push(parcelVerdictText(v));
  for (const k of ['no-map', 'not-installed', 'read-error'] as const) out.push(floodPointText({ kind: k }).title, ...floodPointText({ kind: k }).lines);
  out.push(parcelCheckText('pending'), parcelCheckText('failed'), parcelCheckText({ kind: 'too-large' }), parcelCheckText({ kind: 'read-error' }));
  return out;
}

describe('flood zone words', () => {
  it('the legend lists only the classes present, each in plain words with FEMA’s term', () => {
    const legend = floodLegend(macon);
    expect(legend.map((e) => e.name)).toEqual(['Floodway', 'High risk', 'Moderate risk', 'Not shaded']);
    expect(legend[1]!.detail).toBe('Reached by a flood with a 1 in 100 chance each year. FEMA zones A and AE.');
    expect(legend[2]!.detail).toBe('Reached by a flood with a 1 in 500 chance each year. FEMA zone X, shaded.');
    expect(legend[0]!.detail).toContain('regulatory floodway');
  });

  it('the unshaded line says it may be minimal risk or no FEMA map, and never low risk', () => {
    const last = floodLegend(macon).at(-1)!;
    expect(last.swatch).toBeNull();
    expect(last.detail).toContain('no FEMA flood map');
    expect(last.detail).toContain('Minimal risk');
  });

  it('does not say "1 in 500" for a moderate zone whose subtype is not the 0.2 percent flood', () => {
    const levee = { ...macon, subtypes: ['AREA WITH REDUCED FLOOD HAZARD DUE TO ACCREDITED LEVEE SYSTEM'] };
    expect(floodLegend(levee).find((e) => e.swatch === 'moderate')!.detail).not.toContain('1 in 500');
    expect(zoneMeaning({ cls: 'moderate', subtype: '1 PCT DEPTH LESS THAN 1 FOOT' })[0]).toContain('less than 1 foot deep');
    expect(zoneMeaning({ cls: 'moderate', subtype: '0.2 PCT ANNUAL CHANCE FLOOD HAZARD' })[0]).toContain('1 in 500');
  });

  it('lists zone D, open water and land left off the map only when present', () => {
    const all = floodLegend({ classes: [...FLOOD_CLASSES], zones: [], subtypes: [], exact: false });
    expect(all.map((e) => e.name)).toContain('Not determined');
    expect(all.at(-1)!.detail).toContain('open water');
    expect(all.at(-1)!.detail).toContain('leaves out');
    expect(floodLegend(macon).at(-1)!.detail).not.toContain('open water');
  });

  it('minimal risk is FEMA’s word, not a promise', () => {
    const text = zoneMeaning({ cls: 'minimal', subtype: 'AREA OF MINIMAL FLOOD HAZARD' }).join(' ');
    expect(text).toContain('not a promise');
  });

  it('no feature means no FEMA map, said as such', () => {
    const t = floodPointText({ kind: 'no-map' });
    expect(t.lines[0]).toBe('FEMA has no digital flood map for this place.');
    expect(t.notice).toBe(false);
    expect(t.cls).toBeNull();
  });

  it('a tapped zone gives its class, code, panel, date, elevation and map revision', () => {
    const t = floodPointText({ kind: 'zone', county: 'il-macon', zone: zone({ cls: 'floodway', bfe: 697, unit: 'Feet', datum: 'NAVD88', lomr: '24-05-1373P', lomrDate: '2024-11-29' }) });
    expect(t.title).toBe('Floodway');
    expect(t.notice).toBe(true);
    const facts = Object.fromEntries(t.facts.map((f) => [f.label, f.value]));
    expect(facts).toEqual({
      'FEMA zone': 'AE, floodway',
      'Base flood elevation': '697 ft (NAVD88)',
      'Map panel': '17115C0310D',
      'Map date': 'June 16, 2011',
      'Map revision': '24-05-1373P, in effect November 29, 2024',
    });
  });

  it('a high-risk zone without an elevation says where the elevation is', () => {
    const f = zoneFacts(zone({})).find((x) => x.label === 'Base flood elevation')!;
    expect(f.value).toBe('Not in this map');
    expect(zoneFacts(zone({ cls: 'minimal', zone: 'X' })).some((x) => x.label === 'Base flood elevation')).toBe(false);
  });

  it('the parcel sentences', () => {
    expect(parcelVerdictText({ kind: 'high', extent: 'part' })).toBe('FEMA’s flood map shows part of this parcel in a high-risk flood zone.');
    expect(parcelVerdictText({ kind: 'clear', moderate: null })).toBe('FEMA’s flood map shows no part of this parcel in a high-risk flood zone.');
    expect(parcelVerdictText({ kind: 'near-high' })).toMatch(/within 10\sft \(3\sm\)/);
    expect(parcelVerdictText({ kind: 'unmapped', extent: 'all' })).toBe('FEMA has no digital flood map for this parcel.');
  });

  it('never calls a place safe, never uses an em dash, and always ends sentences', () => {
    for (const t of everyText()) {
      expect(t).not.toMatch(/\bsafe\b/i);
      expect(t).not.toContain('—');
      // "Low risk" appears only as "does not mean low risk".
      expect(t.replace('does not mean low risk', '')).not.toMatch(/\blow[- ]risk\b/i);
    }
    for (const v of VERDICTS) expect(parcelVerdictText(v)).toMatch(/\.$/);
  });

  it('the notice says what the map is, that letters can change it, and where the official map is', () => {
    expect(FLOOD_NOTICE).toContain('as of the map date shown');
    expect(FLOOD_NOTICE).toContain('letter');
    expect(FLOOD_NOTICE).toContain('lender');
    expect(FLOOD_NOTICE).toContain('msc.fema.gov');
  });
});

describe('flood zone fields', () => {
  it('reads a feature, and reads an unknown class as not determined, never as a lower risk', () => {
    const z = readFloodZone({ class: 'high', zone: 'AE', panel: '17019C0426D', eff_date: '2021-07-14', bfe: '712.5' });
    expect(z).toMatchObject({ cls: 'high', zone: 'AE', panel: '17019C0426D', effDate: '2021-07-14', bfe: 712.5, depth: null, lomr: '' });
    expect(readFloodZone({ class: 'something new' }).cls).toBe('undetermined');
  });

  it('reads what an archive holds from its tilestats, and lists every class when one cannot say', () => {
    const meta = {
      tilestats: {
        layers: [
          {
            layer: 'flood',
            attributes: [
              { attribute: 'class', values: ['minimal', 'high', 'floodway'] },
              { attribute: 'zone', values: ['AE', 'X'] },
            ],
          },
        ],
      },
    };
    const one = floodContentsFromTilestats(meta);
    expect(one?.classes).toEqual(['floodway', 'high', 'minimal']);
    expect(mergeFloodContents([one, { classes: ['moderate'], zones: ['A'], subtypes: [] }]).classes).toEqual(['floodway', 'high', 'moderate', 'minimal']);
    expect(mergeFloodContents([one, null]).exact).toBe(false);
    expect(floodContentsFromTilestats({})).toBeNull();
  });
});
