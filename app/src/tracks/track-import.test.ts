// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import type { InterchangeTrack, TrackPoint } from '../interchange/items';
import { planTrackImport, pointCount, type TrackSummary } from './track-import';

const pt = (lng: number, lat: number, time: string | null = null): TrackPoint => ({ lng, lat, elevationM: null, time });
const walk: TrackPoint[][] = [[pt(-88.95, 39.84), pt(-88.9501, 39.8401)], [pt(-88.9505, 39.8405)]];
const track = (id: string | null, name: string, segments = walk): InterchangeTrack => ({ id, name, notes: '', segments });
const ids = () => {
  let n = 0;
  return () => `new-${++n}`;
};

describe('reading the tracks in a file', () => {
  it('counts a track whose id the phone has as already here, and never plans to change it', () => {
    const here: TrackSummary[] = [{ id: 't1', name: 'Something else now', points: 99, first: [0, 0] }];
    const plan = planTrackImport(here, [track('t1', 'Fence line')], ids());
    expect(plan).toEqual({ add: [], same: 1, empty: 0 });
  });

  it("keeps the id of a track this app exported, and gives another program's track a new one", () => {
    const plan = planTrackImport([], [track('from-a-file', 'Fence line'), track(null, 'Creek walk')], ids());
    expect(plan.add.map((a) => [a.id, a.track.name])).toEqual([
      ['from-a-file', 'Fence line'],
      ['new-1', 'Creek walk'],
    ]);
    expect(plan.same).toBe(0);
  });

  it('knows a track from another program again by its name, its number of points and its first point', () => {
    const here: TrackSummary[] = [{ id: 'a', name: 'Creek walk', points: 3, first: [-88.95, 39.84] }];
    expect(planTrackImport(here, [track(null, 'Creek walk')], ids())).toEqual({ add: [], same: 1, empty: 0 });
    // The log keeps 7 decimals, so a first point read back from it still matches the file's.
    const rounded: TrackSummary[] = [{ id: 'a', name: 'Creek walk', points: 3, first: [-88.9500000001, 39.8400000002] }];
    expect(planTrackImport(rounded, [track(null, 'Creek walk')], ids()).same).toBe(1);
    // Another name, another count or another first point is a new track.
    expect(planTrackImport(here, [track(null, 'Creek walk 2')], ids()).add).toHaveLength(1);
    expect(planTrackImport(here, [track(null, 'Creek walk', [walk[0]!])], ids()).add).toHaveLength(1);
    expect(planTrackImport(here, [track(null, 'Creek walk', [[pt(-88.96, 39.84), pt(-88.9501, 39.8401), pt(-88.9505, 39.8405)]])], ids()).add).toHaveLength(1);
  });

  it('knows a track from this app again by its id, so a file read twice adds nothing', () => {
    const first = planTrackImport([], [track('exported-id', 'Fence line')], ids());
    const stored: TrackSummary[] = first.add.map((a) => ({ id: a.id, name: a.track.name, points: pointCount(a.track), first: [a.track.segments[0]![0]!.lng, a.track.segments[0]![0]!.lat] }));
    expect(stored[0]!.id).toBe('exported-id');
    expect(planTrackImport(stored, [track('exported-id', 'Fence line')], ids())).toEqual({ add: [], same: 1, empty: 0 });
  });

  it('compares a track this app exported by the name the user gave it, which may be none', () => {
    // The phone holds the same path under another id, never named. The file shows a day as its name.
    const here: TrackSummary[] = [{ id: 'other-id', name: '', points: 3, first: [walk[0]![0]!.lng, walk[0]![0]!.lat] }];
    const inFile = { ...track('exported-id', 'Track of Dec 5, 2026, 2:05 PM'), own: { name: '', color: 'blue' as const, runs: [], origin: 'recorded' as const, createdAt: '2026-12-05T20:05:00.000Z' } };
    expect(planTrackImport(here, [inFile], ids())).toEqual({ add: [], same: 1, empty: 0 });
  });

  it('takes the same track twice in one file once, and leaves out a track with no points', () => {
    const plan = planTrackImport([], [track('x', 'Fence line'), track('x', 'Fence line'), track(null, 'Copy', walk), track(null, 'Copy', walk), track(null, 'Nothing', [[], []])], ids());
    expect(plan.add.map((a) => a.track.name)).toEqual(['Fence line', 'Copy']);
    expect(plan.empty).toBe(1);
  });
});
