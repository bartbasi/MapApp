// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The service builds the index on first use, once for callers who ask at the
// same time, keeps it while the archives stay the same, and builds again
// when they change.

import { describe, expect, it } from 'vitest';
import { AddressSearchService } from './address-service';
import type { BuildProgress } from './address-archives';
import { encodeAddressTile, fakeArchive, range, street, tileKeyAt } from './test-address-tiles';

const props = (p: object): Record<string, string | number> => p as Record<string, string | number>;
const tile = tileKeyAt(-88.2, 40.1);

function archive(name: string, version = '1', delayMs = 0) {
  const key = name.toUpperCase() + ' ST';
  return fakeArchive(
    'il-a/addresses',
    'il-a',
    new Map([[tile, encodeAddressTile({ ranges: [{ id: 1, properties: props(range({ name: `${name} St`, key, hf: 100, ht: 198 })) }], streets: [{ id: 2, properties: props(street({ name: `${name} St`, key })) }] })]]),
    { version, delayMs },
  );
}

describe('AddressSearchService', () => {
  it('builds nothing until the first search, then builds once for callers at the same time', async () => {
    const a = archive('Oak', '1', 5);
    const s = new AddressSearchService();
    s.setArchives([a]);
    expect(s.state).toBe('not-built');
    expect(a.reads).toBe(0);
    const progress: BuildProgress[] = [];
    const [r1, r2, sug] = await Promise.all([s.search('150 Oak St', {}, (p) => progress.push(p)), s.search('Oak St'), s.suggest('oa')]);
    expect(r1.outcome).toBe('found');
    expect(r2.outcome).toBe('street-only');
    expect(sug.map((x) => x.line)).toEqual(['Oak St, 61820']);
    expect(a.reads).toBe(1);
    expect(s.state).toBe('ready');
    expect(progress[progress.length - 1]).toEqual({ done: 1, total: 1 });
    expect(s.lastReport?.failed).toEqual([]);
  });

  it('keeps the index when the same archives come again, and builds again when they change', async () => {
    const s = new AddressSearchService();
    const first = archive('Oak');
    s.setArchives([first]);
    const i1 = await s.index();
    s.setArchives([archive('Oak')]);
    expect(await s.index()).toBe(i1);
    s.setArchives([archive('Elm', '2')]);
    expect(s.state).toBe('not-built');
    expect((await s.search('150 Elm St')).outcome).toBe('found');
    expect((await s.search('150 Oak St')).outcome).toBe('no-street');
  });

  it('when the archives change during a build, a waiting search gets the new data', async () => {
    const s = new AddressSearchService();
    s.setArchives([archive('Oak', '1', 20)]);
    const pending = s.search('150 Elm St');
    s.setArchives([archive('Elm', '2')]);
    expect((await pending).outcome).toBe('found');
  });

  it('with no address archives, answers that there is no data', async () => {
    const s = new AddressSearchService();
    s.setArchives([]);
    expect((await s.search('150 Oak St')).outcome).toBe('no-data');
  });
});
