// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Test support, not used by the app: synthetic `addresses` tiles with
// feature ids, encoded by hand with pbf, fake archives that serve them, and
// an index built straight from property lists.

import { PbfWriter } from 'pbf';
import { tileAt } from '../parcels/tile-coords';
import { tileBounds } from '../map/tile-math';
import { ADDRESS_ZOOM, type AddressArchive } from './address-archives';
import { AddressIndexBuilder, type AddressIndex, type RangeProps, type StreetProps } from './address-index';

type Value = string | number;

export interface PointFeature {
  id: number;
  properties: Record<string, Value>;
}

function writeValue(v: Value, pbf: PbfWriter): void {
  if (typeof v === 'string') pbf.writeStringField(1, v);
  else if (Number.isInteger(v)) {
    if (v >= 0) pbf.writeVarintField(5, v);
    else pbf.writeSVarintField(6, v);
  } else pbf.writeDoubleField(3, v);
}

/** Encodes a tile with point layers `ranges` and `streets`. Each point sits in the tile's middle. */
export function encodeAddressTile(layers: { ranges?: PointFeature[]; streets?: PointFeature[] }): Uint8Array {
  const pbf = new PbfWriter();
  for (const [name, features] of Object.entries(layers) as [string, PointFeature[]][]) {
    pbf.writeMessage(
      3,
      (_: null, p: PbfWriter) => {
        p.writeVarintField(15, 2);
        p.writeStringField(1, name);
        const keys: string[] = [];
        const values: Value[] = [];
        const ki = new Map<string, number>();
        const vi = new Map<string, number>();
        for (const f of features) {
          const tags: number[] = [];
          for (const [k, v] of Object.entries(f.properties)) {
            if (!ki.has(k)) ki.set(k, keys.push(k) - 1);
            const vk = `${typeof v}:${v}`;
            if (!vi.has(vk)) vi.set(vk, values.push(v) - 1);
            tags.push(ki.get(k)!, vi.get(vk)!);
          }
          p.writeMessage(
            2,
            (_f: null, fp: PbfWriter) => {
              fp.writeVarintField(1, f.id);
              fp.writePackedVarint(2, tags);
              fp.writeVarintField(3, 1);
              fp.writePackedVarint(4, [9, 4096, 4096]); // MoveTo(2048, 2048), zigzag encoded
            },
            null,
          );
        }
        for (const k of keys) p.writeStringField(3, k);
        for (const v of values) p.writeMessage(4, writeValue, v);
        p.writeVarintField(5, 4096);
      },
      null,
    );
  }
  return pbf.finish();
}

export interface FakeAddressArchive extends AddressArchive {
  reads: number;
}

/**
 * A fake archive serving the given tiles (keyed "x/y" at zoom 12), with
 * bounds just inside the tiles' union. `fail` makes every read throw.
 */
export function fakeArchive(
  id: string,
  county: string,
  tiles: Map<string, Uint8Array>,
  options: { area?: string; version?: string; fail?: boolean; delayMs?: number } = {},
): FakeAddressArchive {
  const xs = [...tiles.keys()].map((k) => k.split('/').map(Number) as [number, number]);
  const boxes = xs.map(([x, y]) => tileBounds(ADDRESS_ZOOM, x, y));
  const e = 1e-6;
  const bounds: [number, number, number, number] = [
    Math.min(...boxes.map((b) => b[0])) + e,
    Math.min(...boxes.map((b) => b[1])) + e,
    Math.max(...boxes.map((b) => b[2])) - e,
    Math.max(...boxes.map((b) => b[3])) - e,
  ];
  const a: FakeAddressArchive = {
    id,
    layer: 'addresses',
    county,
    ...(options.area !== undefined ? { area: options.area } : {}),
    countyName: `${county} name`,
    version: options.version ?? '1',
    minzoom: ADDRESS_ZOOM,
    maxzoom: ADDRESS_ZOOM,
    bounds,
    reads: 0,
    async getTile(z, x, y) {
      a.reads++;
      if (options.delayMs) await new Promise((r) => setTimeout(r, options.delayMs));
      if (options.fail) throw new Error('read failed');
      if (z !== ADDRESS_ZOOM) return undefined;
      const t = tiles.get(`${x}/${y}`);
      return t ? (t.slice().buffer as ArrayBuffer) : undefined;
    },
  };
  return a;
}

/** The zoom 12 tile key ("x/y") under a point. */
export function tileKeyAt(lng: number, lat: number): string {
  const t = tileAt(lng, lat, ADDRESS_ZOOM);
  return `${t.x}/${t.y}`;
}

let nextId = 1000;

/** A range's properties with defaults filled in. */
export function range(p: Partial<RangeProps> & Pick<RangeProps, 'name' | 'key' | 'hf' | 'ht'>): RangeProps {
  return { par: 'B', zip: '61820', x0: -88.2, y0: 40.1, x1: -88.2, y1: 40.101, ...p };
}

/** A street's properties with defaults filled in. */
export function street(p: Partial<StreetProps> & Pick<StreetProps, 'name' | 'key'>): StreetProps {
  return { zip: '61820', x: -88.2, y: 40.1005, w: -88.201, s: 40.1, e: -88.199, n: 40.101, ...p };
}

/** An index built straight from properties, one source. Ids are given or made up. */
export function indexOf(ranges: (RangeProps & { id?: number })[], streets: (StreetProps & { id?: number })[] = []): AddressIndex {
  const b = new AddressIndexBuilder();
  const src = b.addSource({ archiveId: 'test/addresses', county: 'test', countyName: 'Test County' });
  for (const { id, ...p } of ranges) b.addRange(id ?? nextId++, p as unknown as Record<string, unknown>, src);
  for (const { id, ...p } of streets) b.addStreet(id ?? nextId++, p as unknown as Record<string, unknown>, src);
  return b.build();
}
