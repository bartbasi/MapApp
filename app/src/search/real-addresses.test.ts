// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Optional check against the real `addresses` archives of both counties,
// built on the development machine and not committed. Skipped when they are
// not there. It builds the index the way the app does, through PMTiles
// reads, and runs every lookup of fixtures/address-reference.json, whose
// answers come from pipeline/checks/address_lookup.py on the same archives:
// the same outcome, street key, results (by feature id) and positions to
// 1e-6 degrees. It also prints the build time, memory and time per call.

import { PMTiles } from 'pmtiles';
import { describe, expect, it } from 'vitest';
import { diskSource, fs, localPath } from '../downloads/test-node';
import { parseArchiveMeta } from '../platform/archive-meta';
import { ADDRESS_LAYER, archiveTiles, buildAddressIndex, decodeAddressTile, type AddressArchive } from './address-archives';
import { searchAddress, type AddressSearchResponse } from './address-search';
import { suggestStreets } from './suggest';
import { loadFixture, type PyLookup } from './test-fixture';
import { decompressTile } from '../parcels/parcel-tile';

const fixture = loadFixture();

/** The archive at the fixture's path, or the same county's in data/build once they move there. */
function findArchive(rel: string): string | undefined {
  for (const r of [rel, rel.replace('data/build-next/', 'data/build/')]) {
    const p = localPath(`../../../${r}`);
    if (p && fs?.existsSync(p)) return p;
  }
  return undefined;
}

const files = fixture.archives.map(findArchive);
const present = !!fs && files.every((f) => f !== undefined);

function openArchive(file: string): AddressArchive & { close(): void } {
  const meta = parseArchiveMeta(JSON.parse(fs!.readFileSync(file.replace(/\.pmtiles$/, '.meta.json'), 'utf8')));
  const src = diskSource(file);
  const pm = new PMTiles(src);
  return {
    id: `${meta.county}/${ADDRESS_LAYER}`,
    layer: ADDRESS_LAYER,
    county: meta.county,
    countyName: meta.countyName,
    version: `${meta.buildDate}|${meta.bytes}`,
    minzoom: meta.minzoom,
    maxzoom: meta.maxzoom,
    bounds: meta.bounds,
    getTile: async (z, x, y) => (await pm.getZxy(z, x, y))?.data,
    close: () => src.close(),
  };
}

/** The TypeScript response in the reference's words. */
function pyOutcome(r: AddressSearchResponse): string {
  const base = {
    'no-data': 'no data',
    'no-street': 'no street',
    found: 'found',
    'found-in-several-zips': 'found in several ZIP codes',
    'street-only': 'street only',
    'number-not-listed': 'number not in any range; street only',
  }[r.outcome];
  if (!r.notInZip) return base;
  if (r.outcome === 'found' || r.outcome === 'found-in-several-zips') return `street not in ZIP ${r.notInZip}; found elsewhere`;
  return `street not in ZIP ${r.notInZip}; ${base} elsewhere`;
}

/** Differences between the two answers to one lookup; empty when they agree. */
function compare(py: PyLookup, ts: AddressSearchResponse): string[] {
  const out: string[] = [];
  const say = (what: string, want: unknown, got: unknown) => {
    if (JSON.stringify(want) !== JSON.stringify(got)) out.push(`${what}: want ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
  };
  say('outcome', py.outcome, pyOutcome(ts));
  say('street', py.street, ts.streetKey);
  say('level', py.level, ts.match);
  say('ignored', py.ignoredWords, ts.ignoredWords);
  say('zip', py.zip, ts.parsed.zip);
  // A number past 2^53 (typed as 17 digits) is not exact in JavaScript; no range holds one, so compare it as a number.
  const h = ts.parsed.house;
  if (py.number !== null && /^\d{16,}$/.test(py.number) && h) say('number', Number(py.number), h.number);
  else say('number', py.number, h ? `${h.prefix}${h.number}` : null);
  say('ids', py.results.map((r) => r.id).sort(), ts.results.map((r) => r.id).sort());
  const byId = new Map(ts.results.map((r) => [r.id, r]));
  for (const p of py.results) {
    const t = byId.get(p.id);
    if (!t) continue;
    if (Math.abs(t.position[0] - p.lon) > 1e-6 || Math.abs(t.position[1] - p.lat) > 1e-6) out.push(`position of ${p.id}: want ${p.lon},${p.lat}, got ${t.position}`);
    say(`kind of ${p.id}`, p.kind === 'range' ? 'block' : 'street', t.placement);
    say(`name of ${p.id}`, p.name, t.streetName);
    say(`zip of ${p.id}`, p.zip, t.zip);
    if (p.extent) say(`extent of ${p.id}`, p.extent, t.extent.kind === 'street' ? t.extent.bounds : null);
    if (p.numbers) say(`numbers of ${p.id}`, p.numbers, t.numberSpan);
  }
  return out;
}

const heap = (): number => {
  (globalThis as { gc?: () => void }).gc?.();
  return (globalThis as { process?: { memoryUsage(): { heapUsed: number } } }).process!.memoryUsage().heapUsed;
};

const now = () => performance.now();

describe.skipIf(!present)('real addresses archives of both counties', () => {
  it('stores every coordinate to 6 decimals, so whole millionths lose nothing', async () => {
    let n = 0;
    for (const f of files) {
      const a = openArchive(f!);
      for (const t of archiveTiles(a)) {
        const raw = await a.getTile(12, t.x, t.y);
        if (!raw) continue;
        const { ranges, streets } = decodeAddressTile(await decompressTile(raw));
        for (const [, p] of [...ranges, ...streets]) {
          for (const k of ['x0', 'y0', 'x1', 'y1', 'xm', 'ym', 'x', 'y', 'w', 's', 'e', 'n']) {
            const v = p[k];
            if (typeof v !== 'number') continue;
            n++;
            if (Math.round(v * 1e6) / 1e6 !== v) throw new Error(`${k} = ${v} has more than 6 decimals`);
          }
        }
      }
      a.close();
    }
    expect(n).toBeGreaterThan(200000);
  }, 120000);

  it('agrees with the Python reference on every lookup, and is quick', async () => {
    const archives = files.map((f) => openArchive(f!));
    const before = heap();
    const t0 = now();
    const report = await buildAddressIndex(archives);
    const buildMs = now() - t0;
    const after = heap();
    const { index } = report;
    expect(report.failed).toEqual([]);
    // Both counties: about 24,000 and 17,000 ranges, 4,000 and 2,800 streets (pipeline/README.md).
    expect(index.rangeCount).toBeGreaterThan(40000);
    expect(index.streetCount).toBeGreaterThan(6500);

    const named = fixture.lookups.filter((l) => l.named);
    expect(named.length).toBe(20);
    const wrong: { input: string; diffs: string[] }[] = [];
    for (const py of fixture.lookups) {
      const ts = searchAddress(index, py.input, { limit: Infinity });
      const diffs = compare(py, ts);
      if (diffs.length > 0) wrong.push({ input: py.input, diffs });
    }
    expect(wrong).toEqual([]);

    // Times per call: the median of five rounds, since the machine may be busy.
    const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
    const perCall = (inputs: readonly string[], call: (s: string) => unknown): { median: number; worst: number } => {
      const times = inputs.map((s) => median(Array.from({ length: 5 }, () => {
        const t = now();
        call(s);
        return now() - t;
      })));
      return { median: median(times), worst: Math.max(...times) };
    };
    const near: [number, number] = [-88.24, 40.11];
    const search = perCall(fixture.lookups.map((l) => l.input), (s) => searchAddress(index, s, { near }));

    // Suggestions on every keystroke of a few typed addresses.
    const typed = ['102 n first st', '2701 county road 1200 n', '1401 west green', 'prospect', '250 n main st', '2000 n oakland ave', 'eldorado'];
    const prefixes = typed.flatMap((t) => Array.from({ length: t.length }, (_, i) => t.slice(0, i + 1)));
    suggestStreets(index, 'x', { near }); // the first call makes the per-key word lists
    const suggest = perCall(prefixes, (s) => suggestStreets(index, s, { near }));
    const ms = (x: { median: number; worst: number }) => `median ${x.median.toFixed(2)} ms, slowest ${x.worst.toFixed(2)} ms`;

    console.log(
      `address index: ${index.rangeCount} ranges, ${index.streetCount} streets, ${index.keys.length} keys, ` +
        `${report.tiles} tiles, ${index.counts.duplicates} duplicates removed; built in ${buildMs.toFixed(0)} ms; ` +
        `heap +${((after - before) / 1048576).toFixed(1)} MB (typed arrays ${(index.arrayBytes / 1048576).toFixed(1)} MB` +
        `${(globalThis as { gc?: unknown }).gc ? '' : ', no --expose-gc so the heap figure includes garbage'}); ` +
        `search ${ms(search)} over ${fixture.lookups.length} inputs; suggestions ${ms(suggest)} over ${prefixes.length} keystrokes`,
    );
    expect(index).toBeTruthy();
    archives.forEach((a) => a.close());
  }, 120000);

  it('suggests streets for partial text, nearest first', async () => {
    const archives = files.map((f) => openArchive(f!));
    const { index } = await buildAddressIndex(archives);
    archives.forEach((a) => a.close());
    const champaign: [number, number] = [-88.2434, 40.1164];
    const decatur: [number, number] = [-88.9548, 39.8403];
    const first = suggestStreets(index, '102 n fir', { near: champaign });
    expect(first[0]).toMatchObject({ streetName: 'N 1st St', fill: '102 N 1st St, 61820' });
    // A picked suggestion fills the box with text the search finds exactly.
    const r = searchAddress(index, first[0]!.fill);
    expect(r).toMatchObject({ outcome: 'found', match: 'exact' });
    expect(r.results[0]!.position.map((v) => Number(v.toFixed(6)))).toEqual([-88.238741, 40.11643]);
    // "1200" finds county roads without typing their designator.
    expect(suggestStreets(index, '2701 1200', { near: champaign }).some((s) => s.streetName === 'Co Rd 1200 N')).toBe(true);
    expect(suggestStreets(index, 'county road 120', { near: champaign }).some((s) => s.streetName === 'Co Rd 1200 N')).toBe(true);
    // Nearest first: a Main St near Decatur when the map is at Decatur.
    const main = suggestStreets(index, 'main', { near: decatur });
    expect(main.length).toBeGreaterThan(1);
    expect(main.map((s) => s.distanceM!)).toEqual([...main.map((s) => s.distanceM!)].sort((a, b) => a - b));
    expect(main[0]!.source.county).toBe('il-macon');
    expect(suggestStreets(index, '', { near: decatur })).toEqual([]);
  }, 120000);
});
