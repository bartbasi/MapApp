// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Building the index from archives: every archive read, duplicates removed by
// feature id across tiles and across archives, the first archive credited,
// a failing archive left out and named, progress reported.

import { describe, expect, it } from 'vitest';
import { addressArchivesFrom, archiveTiles, buildAddressIndex, type BuildProgress } from './address-archives';
import { searchAddress } from './address-search';
import { encodeAddressTile, fakeArchive, range, street, tileKeyAt, type PointFeature } from './test-address-tiles';
import type { OpenArchive } from '../map/archives';

const props = (p: object): Record<string, string | number> => p as Record<string, string | number>;

// A block whose point lies on the edge between two tiles, so both tiles hold it.
const edgeBlock: PointFeature = { id: 4503599627370001, properties: props(range({ name: 'Edge St', key: 'EDGE ST', hf: 100, ht: 198, x0: -88.2, y0: 40.1, x1: -88.2, y1: 40.101 })) };
const edgeStreet: PointFeature = { id: 77, properties: props(street({ name: 'Edge St', key: 'EDGE ST' })) };
const otherBlock: PointFeature = { id: 5, properties: props(range({ name: 'Elm St', key: 'ELM ST', hf: 1, ht: 99, x0: -88.15, x1: -88.15 })) };

const t1 = tileKeyAt(-88.2, 40.1);
const [x1, y1] = t1.split('/').map(Number) as [number, number];
const t2 = `${x1 + 1}/${y1}`;

function county() {
  return fakeArchive(
    'il-a/addresses',
    'il-a',
    new Map([
      [t1, encodeAddressTile({ ranges: [edgeBlock, otherBlock], streets: [edgeStreet] })],
      [t2, encodeAddressTile({ ranges: [edgeBlock], streets: [edgeStreet] })],
    ]),
  );
}

describe('archiveTiles', () => {
  it('lists every zoom 12 tile the bounds touch, and none for an archive without zoom 12', () => {
    const a = county();
    expect(archiveTiles(a).map((t) => `${t.x}/${t.y}`).sort()).toEqual([t1, t2].sort());
    expect(archiveTiles({ ...a, minzoom: 13, maxzoom: 14 })).toEqual([]);
  });
});

describe('buildAddressIndex', () => {
  it('keeps a feature found in two tiles once', async () => {
    const { index, failed, tiles } = await buildAddressIndex([county()]);
    expect(failed).toEqual([]);
    expect(tiles).toBe(2);
    expect(index.rangeCount).toBe(2);
    expect(index.streetCount).toBe(1);
    expect(index.counts.duplicates).toBe(2);
    expect(searchAddress(index, '150 Edge St').total).toBe(1);
  });

  it('keeps a feature found in two archives once, credited to the first', async () => {
    const area = fakeArchive('il-a/addresses@area1', 'il-a', new Map([[t1, encodeAddressTile({ ranges: [edgeBlock], streets: [edgeStreet] })]]), { area: 'area1' });
    const { index } = await buildAddressIndex([area, county()]);
    expect(index.rangeCount).toBe(2);
    const r = searchAddress(index, '150 Edge St');
    expect(r.total).toBe(1);
    expect(r.results[0]!.source).toEqual({ archiveId: 'il-a/addresses@area1', county: 'il-a', countyName: 'il-a name', area: 'area1' });
    expect(searchAddress(index, '50 Elm St').results[0]!.source.archiveId).toBe('il-a/addresses');
  });

  it('keeps the id exactly, up to 2^52', async () => {
    const { index } = await buildAddressIndex([county()]);
    expect(searchAddress(index, '150 Edge St').results[0]!.id).toBe(4503599627370001);
  });

  it('reads every archive, not the first that has a tile, and leaves out one that fails', async () => {
    const other = fakeArchive('il-b/addresses', 'il-b', new Map([[t1, encodeAddressTile({ ranges: [{ id: 9, properties: props(range({ name: 'Far Rd', key: 'FAR RD', hf: 1, ht: 9 })) }] })]]));
    const broken = fakeArchive('il-c/addresses', 'il-c', new Map([[t1, new Uint8Array(1)]]), { fail: true });
    const { index, failed } = await buildAddressIndex([county(), broken, other]);
    expect(failed).toEqual([{ archiveId: 'il-c/addresses', reason: 'read failed' }]);
    expect(searchAddress(index, '5 Far Rd').outcome).toBe('found');
    expect(searchAddress(index, '150 Edge St').outcome).toBe('found');
  });

  it('adds nothing from an archive with a tile that is not a vector tile', async () => {
    const bad = fakeArchive('il-d/addresses', 'il-d', new Map([
      [t1, encodeAddressTile({ ranges: [{ id: 11, properties: props(range({ name: 'Gone Rd', key: 'GONE RD', hf: 1, ht: 9 })) }] })],
      [t2, new Uint8Array([0x0a, 0xff, 0xff])],
    ]));
    const { index, failed } = await buildAddressIndex([bad]);
    expect(failed.map((f) => f.archiveId)).toEqual(['il-d/addresses']);
    expect(index.rangeCount).toBe(0);
  });

  it('skips a feature with a missing or wrong field', async () => {
    const odd = fakeArchive('il-e/addresses', 'il-e', new Map([[t1, encodeAddressTile({ ranges: [
      { id: 1, properties: { name: 'No Key St', hf: 1, ht: 9, par: 'B', zip: '61820', x0: 0, y0: 0, x1: 0, y1: 0 } },
      { id: 2, properties: props(range({ name: 'Bad Par St', key: 'BAD PAR ST', hf: 1, ht: 9, par: 'X' as 'B' })) },
      { id: 3, properties: props(range({ name: 'Good St', key: 'GOOD ST', hf: 1, ht: 9 })) },
    ] })]]));
    const { index } = await buildAddressIndex([odd]);
    expect(index.rangeCount).toBe(1);
    expect(index.counts.skipped).toBe(2);
  });

  it('reports progress in tiles, ending at the total', async () => {
    const seen: BuildProgress[] = [];
    await buildAddressIndex([county(), county()], { onProgress: (p) => seen.push(p) });
    expect(seen[0]).toEqual({ done: 0, total: 4 });
    expect(seen[seen.length - 1]).toEqual({ done: 4, total: 4 });
  });

  it('stops when aborted', async () => {
    const ac = new AbortController();
    ac.abort(new Error('stopped'));
    await expect(buildAddressIndex([county()], { signal: ac.signal })).rejects.toThrow('stopped');
  });
});

describe('addressArchivesFrom', () => {
  it('takes only the addresses layer, with county name and a version from the metadata', () => {
    const open = (layer: string, area?: string): OpenArchive =>
      ({
        id: `il-a/${layer}`,
        layer,
        county: 'il-a',
        ...(area ? { area } : {}),
        minzoom: 12,
        maxzoom: 12,
        bounds: [0, 0, 1, 1],
        entry: { county: 'il-a', layer, meta: { countyName: 'A County', buildDate: '2026-12-03', bytes: 5 } },
        getTile: async () => undefined,
        getMetadata: async () => ({}),
      }) as unknown as OpenArchive;
    const got = addressArchivesFrom([open('basemap'), open('addresses', 'x1')]);
    expect(got.map((a) => [a.id, a.countyName, a.version, a.area])).toEqual([['il-a/addresses', 'A County', '2026-12-03|5', 'x1']]);
  });
});
