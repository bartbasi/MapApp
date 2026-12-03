// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import type { Position } from 'geojson';
import { describe, expect, it } from 'vitest';
import { LocalFrame } from './local-frame';
import { joinOutlineRuns } from './outline-chains';

const frame = new LocalFrame(-88.955, 39.845);
const ll = (pts: [number, number][]): Position[] => pts.map(([x, y]) => frame.toLngLat(x, y));

describe('joinOutlineRuns', () => {
  it('joins runs cut at a tile edge, though the two copies differ by a few centimeters', () => {
    // A 40 m square cut by a tile edge at x = 25: the east tile's copy sits 4 cm north.
    const west = ll([[25, 0], [0, 0], [0, 40], [25, 40]]);
    const east = ll([[25, 40.04], [40, 40.04], [40, 0.04], [25, 0.04]]);
    const chains = joinOutlineRuns([west, east]);
    expect(chains).toHaveLength(1);
    expect(chains[0]!.closed).toBe(true);
    expect(chains[0]!.hole).toBe(false);
    // The two points made by the cut on the west side are kept; the east copy's are merged into them.
    expect(chains[0]!.points).toHaveLength(6);
  });

  it('joins runs given backwards or in any order', () => {
    const a = ll([[0, 0], [10, 0]]);
    const b = ll([[10, 10], [10, 0]]);
    const c = ll([[10, 10], [0, 10], [0, 0]]);
    const chains = joinOutlineRuns([b, c, a]);
    expect(chains).toHaveLength(1);
    expect(chains[0]!.closed).toBe(true);
  });

  it('keeps a run already closed in one tile', () => {
    const chains = joinOutlineRuns([ll([[0, 0], [10, 0], [10, 10], [0, 0]])]);
    expect(chains[0]!.closed).toBe(true);
    expect(chains[0]!.points).toHaveLength(3);
  });

  it('does not join ends further apart than the tolerance', () => {
    const chains = joinOutlineRuns([ll([[0, 0], [10, 0]]), ll([[10.5, 0], [20, 0]])]);
    expect(chains).toHaveLength(2);
    expect(chains.every((c) => !c.closed)).toBe(true);
  });

  it('tells parts from holes', () => {
    const outer = ll([[0, 0], [50, 0], [50, 50], [0, 50], [0, 0]]);
    const hole = ll([[20, 20], [30, 20], [30, 30], [20, 30], [20, 20]]);
    const apart = ll([[100, 0], [110, 0], [110, 10], [100, 10], [100, 0]]);
    const chains = joinOutlineRuns([outer, hole, apart]);
    expect(chains.map((c) => c.hole)).toEqual([false, true, false]);
  });

  it('gives nothing for nothing', () => {
    expect(joinOutlineRuns([])).toEqual([]);
    expect(joinOutlineRuns([[[1, 2]]])).toEqual([]);
  });
});
