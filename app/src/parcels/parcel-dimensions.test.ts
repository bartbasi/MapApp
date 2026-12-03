// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Parcels are drawn in meters on synthetic zoom 16 tiles (test-tiles.ts),
// rounded to tile units as the real archive is, and read back through the
// parcel source, so the measurement sees what the app sees: pieces cut at
// tile edges and points rounded to 0.11 m.

import { describe, expect, it } from 'vitest';
import { dimensionFeatures, labelWidthPx, middleOf, showFromZoom, zoomForPixels, type DimensionLabelProps } from './dimension-features';
import { dimensionSummary, sideLabel } from './dimension-text';
import { STORED_LENGTH_ERROR_M, parcelDimensions } from './parcel-dimensions';
import { sideList } from './side-list';
import { StoredParcelSource } from './stored-parcel-source';
import { SynthWorld, rect, type MeterParcel } from './test-tiles';

const world = new SynthWorld();
const E = world.edges();
const p = (pid: string, ...rings: [number, number][][]): MeterParcel => ({ properties: { pid, owner: 'OWNER', county: 'il-test' }, rings });

async function measure(parcels: MeterParcel[], pid: string, east: number, north: number) {
  const src = new StoredParcelSource([world.archive(parcels)]);
  const outline = await src.outline(pid, 'il-test', world.at(east, north));
  expect(outline).not.toBeNull();
  return parcelDimensions(outline!);
}

const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);

describe('parcelDimensions', () => {
  it('measures a parcel cut by a tile edge from its whole outline', async () => {
    // 120 m by 80 m, across the centre tile's east edge.
    const d = await measure([p('P', rect(E.east - 60, -40, E.east + 60, 40))], 'P', E.east - 10, 0);
    expect(d.complete).toBe(true);
    expect(d.sides).toHaveLength(4);
    const want = [80, 80, 120, 120];
    sorted(d.sides.map((s) => s.lengthM)).forEach((l, i) => expect(Math.abs(l - want[i]!)).toBeLessThan(STORED_LENGTH_ERROR_M));
    expect(d.perimeterM).toBeCloseTo(400, 0);
    expect(Math.abs(d.areaM2 - 9600)).toBeLessThan(400 * 0.081);
    expect(d.parts).toBe(1);
    expect(d.holes).toBe(0);
    expect(d.corners).toHaveLength(4);
  });

  it('measures a parcel across the corner where four tiles meet', async () => {
    const d = await measure([p('P', rect(E.east - 30, E.north - 25, E.east + 50, E.north + 45))], 'P', E.east - 5, E.north - 5);
    expect(d.complete).toBe(true);
    const want = [70, 70, 80, 80];
    sorted(d.sides.map((s) => s.lengthM)).forEach((l, i) => expect(Math.abs(l - want[i]!)).toBeLessThan(STORED_LENGTH_ERROR_M));
  });

  it('measures a parcel with a hole, and one in two parts', async () => {
    const holed = await measure([p('H', rect(-100, -100, 100, 100), rect(-20, -20, 20, 20).reverse())], 'H', -90, 0);
    expect(holed.parts).toBe(1);
    expect(holed.holes).toBe(1);
    expect(holed.sides).toHaveLength(8);
    expect(holed.perimeterM).toBeCloseTo(800 + 160, 0);
    expect(Math.abs(holed.areaM2 - (40000 - 1600))).toBeLessThan(960 * 0.081);

    const twoParts = await measure([p('T', rect(-100, -50, -60, 50), rect(60, -50, 100, 50))], 'T', -80, 0);
    expect(twoParts.parts).toBe(2);
    expect(twoParts.sides).toHaveLength(8);
    expect(Math.abs(twoParts.areaM2 - 8000)).toBeLessThan(560 * 0.081);
  });

  it('says so when the parcel reaches past the tiles it may read', async () => {
    const src = new StoredParcelSource([world.archive([p('B', rect(-1500, -100, 1500, 100))])]);
    const outline = await src.outline('B', 'il-test', world.at(0, 0), { maxTiles: 3 });
    const d = parcelDimensions(outline!);
    expect(d.complete).toBe(false);
    expect(dimensionSummary(d, 10, 'ready').kind).toBe('unavailable');
    expect(dimensionFeatures(d).features).toHaveLength(0);
  });
});

describe('the words', () => {
  it('labels sides in whole feet, in feet up to a mile, with about where it belongs', () => {
    expect(sideLabel(20.1168, false)).toBe('66 ft');
    expect(sideLabel(39.9, true)).toBe('about 131 ft');
    expect(sideLabel(804.672, false)).toBe('2,640 ft');
    expect(sideLabel(1931.2, false)).toBe('1.2 mi');
  });

  it('sums up a lot, with the county acreage beside the area of the lines', async () => {
    const d = await measure([p('L', rect(0, 0, 15.24, 45.72))], 'L', 5, 5);
    const s = dimensionSummary(d, 0.16, 'ready');
    expect(s.kind).toBe('ready');
    if (s.kind !== 'ready') return;
    const plain = (t: string) => t.replace(/ /g, ' ');
    expect(s.facts.map((f) => [f.label, plain(f.value)])).toEqual([
      ['Sides', '4'],
      ['Perimeter', '400 ft (122 m)'],
      ['Area of the lines', '0.17 acres (7,500 sq ft)'],
      ['County acreage', '0.2 acres'],
    ]);
    // Every side, clockwise from the north side; with four sides the longest and shortest are not repeated.
    expect(s.sides.map((g) => [g.title, g.items.map((i) => `${i.name} ${plain(i.length)}`)])).toEqual([[null, ['North side 50 ft', 'East side 150 ft', 'South side 50 ft', 'West side 150 ft']]]);
    expect(s.notes).toEqual(['Measured on the county’s tax map lines, not a legal survey.']);
  });

  it('names the sides of a parcel with a hole and one in two parts', async () => {
    const plain = (t: string) => t.replace(/\u00a0/g, ' ');
    const words = (g: ReturnType<typeof sideList>) => g.map((x) => [x.title, x.items.map((i) => `${i.name} ${plain(i.length)}`)]);
    const holed = await measure([p('H', rect(-100, -100, 100, 100), rect(-20, -20, 20, 20).reverse())], 'H', -90, 0);
    expect(words(sideList(holed, sideLabel))).toEqual([
      ['Outer edge', ['North side 656 ft', 'East side 656 ft', 'South side 656 ft', 'West side 656 ft']],
      ['Hole', ['North side 132 ft', 'East side 131 ft', 'South side 132 ft', 'West side 131 ft']],
    ]);
    const twoParts = await measure([p('T', rect(-100, -50, -60, 50), rect(60, -50, 100, 50))], 'T', -80, 0);
    const g = sideList(twoParts, sideLabel);
    expect(g.map((x) => x.title)).toEqual(['Part 1', 'Part 2']);
    expect(g[0]!.items.map((i) => i.name)).toEqual(['North side', 'East side', 'South side', 'West side']);
  });

  it('folds a long list and gives the longest and shortest then', async () => {
    // A comb-shaped lot with 12 sides.
    const comb: [number, number][] = [[0, 0], [60, 0], [60, 40], [50, 40], [50, 10], [40, 10], [40, 40], [20, 40], [20, 10], [10, 10], [10, 40], [0, 40], [0, 0]];
    const d = await measure([p('C', comb)], 'C', 5, 5);
    const s = dimensionSummary(d, null, 'ready');
    if (s.kind !== 'ready') throw new Error(s.kind);
    expect(s.sides[0]!.items).toHaveLength(12);
    expect(s.facts.map((f) => f.label)).toContain('Longest side');
  });

  it('says what it is doing and when it cannot measure', () => {
    expect(dimensionSummary(null, null, 'pending')).toEqual({ kind: 'pending' });
    expect(dimensionSummary(null, null, 'failed').kind).toBe('unavailable');
  });
});

describe('dimensionFeatures', () => {
  it('puts a label at the middle of its side, along the line', () => {
    const [lng, lat] = middleOf([[-88.955, 39.845], [-88.954, 39.845], [-88.954, 39.847]]);
    // The path is 85.6 m east then 222.1 m north: its middle is 68.2 m up the second piece.
    expect(lng).toBeCloseTo(-88.954, 9);
    expect(lat).toBeCloseTo(39.845 + 68.24 / 111031.7, 6);
  });

  it('shows a label only from the zoom at which its side can hold it', () => {
    // At the equator zoom 0 is 512 px for 40,075 km: 78,271.5 m a pixel.
    expect(zoomForPixels(78271.517, 1, 0)).toBeCloseTo(0, 5);
    // 15 m of side needs 2^z x 512 / (40,075,016.686 x cos 40) >= 60 / 15.
    expect(zoomForPixels(15, 60, 40)).toBeCloseTo(Math.log2((60 * 40075016.686 * Math.cos((40 * Math.PI) / 180)) / (512 * 15)), 9);
    expect(labelWidthPx('66 ft')).toBe(49);
    // The engine tests zoom filters at whole zooms: the threshold is rounded to the nearest.
    expect(showFromZoom(14.2)).toBe(14);
    expect(showFromZoom(14.6)).toBe(15);
  });

  it('gives a small lot its labels later than a field', async () => {
    const lot = await measure([p('L', rect(0, 0, 15.24, 45.72))], 'L', 5, 5);
    const field = await measure([p('F', rect(-200, -150, 200, 150))], 'F', 0, 0);
    const minz = (d: typeof lot) => (dimensionFeatures(d).features.filter((f) => f.properties.part === 'label').map((f) => f.properties.minzoom));
    expect(Math.min(...minz(lot))).toBeGreaterThan(Math.max(...minz(field)));
    const labels = dimensionFeatures(lot).features.filter((f) => f.properties.part === 'label');
    expect(labels.map((f) => (f.properties as DimensionLabelProps).text).sort()).toEqual(['150 ft', '150 ft', '50 ft', '50 ft']);
    expect(dimensionFeatures(lot).features.filter((f) => f.properties.part === 'corner')).toHaveLength(4);
  });
});
