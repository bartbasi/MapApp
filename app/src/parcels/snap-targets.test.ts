// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { snapPoint } from '../measure/snap';
import { StoredParcelSource } from './stored-parcel-source';
import { M_PER_DEG_LAT, M_PER_DEG_LNG, SynthWorld, rect, type MeterParcel } from './test-tiles';

const world = new SynthWorld();
const E = world.edges();
const p = (pid: string, ...rings: [number, number][][]): MeterParcel => ({ properties: { pid, owner: 'OWNER', county: 'il-test' }, rings });
const meters = (ll: readonly [number, number]) => [(ll[0] - world.origin.lng) * M_PER_DEG_LNG, (ll[1] - world.origin.lat) * M_PER_DEG_LAT];

describe('snap targets from the parcel source', () => {
  it('finds the corners and property lines near a point, and not the tile clip edges', async () => {
    // Two lots side by side, the pair cut by the centre tile's east edge.
    const src = new StoredParcelSource([world.archive([p('A', rect(E.east - 40, 0, E.east - 10, 50)), p('B', rect(E.east - 10, 0, E.east + 20, 50))])]);
    const at = world.at(E.east - 9, 1);
    const t = await src.snapTargets(at, 5);
    expect(t.corners.length).toBeGreaterThan(0);
    // The shared corner at (east - 10, 0) is found, from either lot.
    expect(t.corners.some((c) => Math.hypot(meters(c)[0]! - (E.east - 10), meters(c)[1]! - 0) < 0.12)).toBe(true);
    // A point near the tile edge but away from any line snaps to nothing.
    const off = await src.snapTargets(world.at(E.east, 25), 5);
    expect(snapPoint([world.at(E.east, 25).lng, world.at(E.east, 25).lat], off, 5)).toBeNull();
    // A point 2 m inside lot B, mid-side, snaps onto the line between the lots.
    const mid = world.at(E.east - 8, 25);
    const s = snapPoint([mid.lng, mid.lat], await src.snapTargets(mid, 5), 5)!;
    expect(s.kind).toBe('line');
    expect(Math.abs(meters(s.at)[0]! - (E.east - 10))).toBeLessThan(0.12);
  });

  it('gives nothing where no archive reaches', async () => {
    const src = new StoredParcelSource([world.archive([p('A', rect(0, 0, 10, 10))])]);
    expect(await src.snapTargets({ lng: 10, lat: 10 }, 5)).toEqual({ corners: [], lines: [], covered: false });
  });
});
