// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Optional check against the real flood archives built on the development
// machine (data/build, never committed). Skipped when the files are not
// there. The places are the ones named for this layer: Lake Decatur and the
// Sangamon River (floodway), downtown Decatur (minimal), Boneyard Creek in
// Champaign (floodway through town) and Macon County's southern edge, where
// Shelby County has no FEMA digital map.

import { PMTiles, type RangeResponse, type Source } from 'pmtiles';
import { describe, expect, it } from 'vitest';
import type { TileArchive } from '../map/tile-resolver';
import { StoredFloodSource } from './flood-source';

interface Fs {
  existsSync(p: URL): boolean;
  readFileSync(p: URL): Uint8Array;
}

const fs = (globalThis as { process?: { getBuiltinModule?(id: string): unknown } }).process?.getBuiltinModule?.('node:fs') as Fs | undefined;
const counties = [
  { county: 'il-macon', bounds: [-89.2179, 39.6526, -88.745, 40.0554] as [number, number, number, number] },
  { county: 'il-champaign', bounds: [-88.4637, 39.879, -87.9287, 40.4007] as [number, number, number, number] },
];
const files = counties.map((c) => ({ ...c, file: new URL(`../../../data/build/${c.county}/flood.pmtiles`, import.meta.url) }));
const present = !!fs && files.every((f) => fs.existsSync(f.file));

function archives(): TileArchive[] {
  return files.map(({ county, bounds, file }) => {
    const bytes = new Uint8Array(fs!.readFileSync(file));
    const source: Source = {
      getKey: () => `${county}/flood`,
      getBytes: async (offset: number, length: number): Promise<RangeResponse> => ({ data: bytes.slice(offset, offset + length).buffer as ArrayBuffer }),
    };
    const pm = new PMTiles(source);
    return { id: `${county}/flood`, layer: 'flood', county, minzoom: 10, maxzoom: 15, bounds, getTile: async (z, x, y) => (await pm.getZxy(z, x, y))?.data };
  });
}

describe.skipIf(!present)('real flood archives', () => {
  const source = present ? new StoredFloodSource(archives()) : null;
  const at = async (lng: number, lat: number) => {
    const r = await source!.zoneAt({ lng, lat });
    return r.kind === 'zone' ? r.zone.cls : r.kind;
  };

  it('answers the named places', async () => {
    expect(await at(-88.881, 39.857)).toBe('floodway'); // Lake Decatur
    expect(await at(-89.026, 39.826)).toBe('floodway'); // Sangamon River west of Decatur (39.824 is just off the river: minimal, as the pipeline check also finds)
    expect(await at(-88.9548, 39.842)).toBe('minimal'); // downtown Decatur
    expect(await at(-88.2278, 40.1112)).toBe('minimal'); // beside Boneyard Creek, Champaign (the pipeline check agrees)
    expect(await at(-88.238, 40.113)).toBe('floodway'); // Boneyard Creek, in map revision 18-05-1977P
    expect(await at(-88.95, 39.6505)).toBe('no-map'); // Shelby County, no FEMA digital map
    expect(await at(-90.5, 39.0)).toBe('not-installed'); // far outside both archives
  });

  it('gives a panel and a date with every zone', async () => {
    const r = await source!.zoneAt({ lng: -88.881, lat: 39.857 });
    expect(r.kind).toBe('zone');
    if (r.kind !== 'zone') return;
    expect(r.zone.panel).toMatch(/^17\d{3}C\d{4}[A-Z]$/);
    expect(r.zone.effDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
