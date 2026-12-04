// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Reads every tile of every installed `addresses` archive into an
// AddressIndex, through the same archive interface the map uses
// (map/archives.ts). Unlike map tiles, address tiles are not whole: a
// county's file holds only that county's ranges, so every archive is read,
// not the first that has a tile, and a feature seen twice (on a tile edge,
// on the county line, or in a county archive and a downloaded area's) is
// kept once, the first time, by feature id (pipeline/README.md, "What the
// app must know about the tiles").

import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { ADDRESSES_LAYER } from '../downloads/catalog';
import type { OpenArchive } from '../map/archives';
import type { TileArchive } from '../map/tile-resolver';
import { decompressTile } from '../parcels/parcel-tile';
import { tileAt } from '../parcels/tile-coords';
import { AddressIndexBuilder, type AddressIndex } from './address-index';

/** The archive layer id of the address search data (D39): one name with the download code's. */
export const ADDRESS_LAYER = ADDRESSES_LAYER;
/** The one zoom the layer has. */
export const ADDRESS_ZOOM = 12;

/** One installed `addresses` archive. */
export interface AddressArchive extends TileArchive {
  readonly countyName: string;
  /**
   * What changes when the archive's contents change (build date and size).
   * Two archive lists with the same ids and versions give the same index.
   */
  readonly version: string;
}

/** The `addresses` archives among the open archives of a data session, in lookup order. */
export function addressArchivesFrom(archives: readonly OpenArchive[]): AddressArchive[] {
  return archives
    .filter((a) => a.layer === ADDRESS_LAYER)
    .map((a) => ({
      id: a.id,
      layer: a.layer,
      county: a.county,
      ...(a.area !== undefined ? { area: a.area } : {}),
      minzoom: a.minzoom,
      maxzoom: a.maxzoom,
      bounds: a.bounds,
      getTile: (z: number, x: number, y: number, signal?: AbortSignal) => a.getTile(z, x, y, signal),
      countyName: a.entry.meta.countyName,
      version: `${a.entry.meta.buildDate}|${a.entry.meta.bytes}`,
    }));
}

/** A name for an archive list: equal when the index built from it would be equal. */
export function archiveListSignature(archives: readonly AddressArchive[]): string {
  return archives.map((a) => `${a.id}|${a.version}`).join('\n');
}

/** Progress of a build, in tiles. */
export interface BuildProgress {
  done: number;
  total: number;
}

export interface BuildOptions {
  onProgress?: (p: BuildProgress) => void;
  signal?: AbortSignal;
  /** How many tile reads are in flight at once. Default 4. */
  concurrency?: number;
}

/** What a build read, besides the index. */
export interface BuildReport {
  index: AddressIndex;
  /** Archives that could not be read, with the reason; their data is not in the index. */
  failed: { archiveId: string; reason: string }[];
  tiles: number;
  ms: number;
}

/** The zoom 12 tiles that may hold an archive's data: every tile its bounds touch. */
export function archiveTiles(a: Pick<TileArchive, 'bounds' | 'minzoom' | 'maxzoom'>): { x: number; y: number }[] {
  if (ADDRESS_ZOOM < a.minzoom || ADDRESS_ZOOM > a.maxzoom) return [];
  const [w, s, e, n] = a.bounds;
  const nw = tileAt(w, Math.min(n, 85), ADDRESS_ZOOM);
  const se = tileAt(e, Math.max(s, -85), ADDRESS_ZOOM);
  const out: { x: number; y: number }[] = [];
  for (let x = nw.x; x <= se.x; x++) for (let y = nw.y; y <= se.y; y++) out.push({ x, y });
  return out;
}

type Feature = [id: number | undefined, properties: Record<string, unknown>];

/** The features of one tile's two layers. Throws on a tile that is not a vector tile. */
export function decodeAddressTile(bytes: Uint8Array): { ranges: Feature[]; streets: Feature[] } {
  const vt = new VectorTile(new PbfReader(bytes));
  const read = (name: string): Feature[] => {
    const layer = vt.layers[name];
    const out: Feature[] = [];
    if (layer) for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i);
      out.push([f.id, f.properties]);
    }
    return out;
  };
  return { ranges: read('ranges'), streets: read('streets') };
}

/** Runs tasks with at most `limit` in flight; results in task order. After a failure no new task starts. */
async function pooled<T>(tasks: readonly (() => Promise<T>)[], limit: number): Promise<T[]> {
  const out: T[] = new Array(tasks.length);
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (next < tasks.length && !failed) {
      const i = next++;
      try {
        out[i] = await tasks[i]!();
      } catch (e) {
        failed = true;
        throw e;
      }
    }
  };
  const settled = await Promise.allSettled(Array.from({ length: Math.max(1, Math.min(limit, tasks.length)) }, worker));
  const bad = settled.find((s): s is PromiseRejectedResult => s.status === 'rejected');
  if (bad) throw bad.reason;
  return out;
}

const now = (): number => globalThis.performance?.now() ?? Date.now();

/**
 * Builds the index from the archives, in their order (a feature in two
 * archives is credited to the first). An archive that fails to read is left
 * out and named in `failed`; the others still make an index. Throws only
 * when aborted.
 */
export async function buildAddressIndex(archives: readonly AddressArchive[], options: BuildOptions = {}): Promise<BuildReport> {
  const start = now();
  const { signal, onProgress } = options;
  const builder = new AddressIndexBuilder();
  const failed: BuildReport['failed'] = [];
  const plan = archives.map((a) => ({ a, tiles: archiveTiles(a) }));
  const total = plan.reduce((n, p) => n + p.tiles.length, 0);
  let done = 0;
  let tiles = 0;
  onProgress?.({ done, total });
  for (const { a, tiles: list } of plan) {
    signal?.throwIfAborted();
    const doneBefore = done;
    try {
      // Read and decode the archive's tiles a few at a time, then add them in
      // tile order, so which copy of a duplicate is kept never depends on read
      // timing, and an archive with one bad tile adds nothing.
      const decoded = await pooled(
        list.map((t) => async () => {
          signal?.throwIfAborted();
          const raw = await a.getTile(ADDRESS_ZOOM, t.x, t.y, signal);
          const features = raw && raw.byteLength > 0 ? decodeAddressTile(await decompressTile(raw)) : null;
          done++;
          onProgress?.({ done, total });
          return features;
        }),
        options.concurrency ?? 4,
      );
      signal?.throwIfAborted();
      const source = builder.addSource({ archiveId: a.id, county: a.county, countyName: a.countyName, ...(a.area !== undefined ? { area: a.area } : {}) });
      for (const tile of decoded) {
        if (!tile) continue;
        for (const [id, p] of tile.ranges) builder.addRange(id, p, source);
        for (const [id, p] of tile.streets) builder.addStreet(id, p, source);
        tiles++;
      }
    } catch (e) {
      if (signal?.aborted) throw signal.reason ?? e;
      failed.push({ archiveId: a.id, reason: e instanceof Error ? e.message : String(e) });
      done = doneBefore + list.length;
      onProgress?.({ done, total });
    }
  }
  return { index: builder.build(), failed, tiles, ms: now() - start };
}
