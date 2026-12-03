// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Joins a parcel's property line runs into whole outlines, for measuring.
//
// parcel-outline.ts gives a parcel's lines as runs that stop at every tile
// edge: each tile speaks only for its own square, so a side that crosses a
// tile edge comes as two runs. Measured as they are, such a side would get
// two lengths. Here the runs are joined end to end into chains. Two runs
// join where an end of one lies within a few centimeters of an end of the
// other: each tile cuts the line at the shared edge from its own copy of the
// parcel, and the copies can differ by a few centimeters (see
// parcel-scene.ts), so the ends rarely match exactly. A chain whose two ends
// meet is a closed ring: one part of the parcel, or a hole in it.

import type { Position } from 'geojson';
import { LocalFrame } from './local-frame';
import { insideRings } from './planar';

/** How close two run ends must be to join, in meters. Far wider than the copies' few centimeters, far narrower than any lot. */
export const JOIN_TOLERANCE_M = 0.3;

export interface OutlineChain {
  /** The points in order, without the first repeated at the end. */
  points: Position[];
  /** The two ends meet: a whole ring. */
  closed: boolean;
  /** A closed ring that lies inside another ring of the same parcel: a hole (or a part inside a hole). */
  hole: boolean;
}

/** Joins runs into chains. Runs of fewer than two points are ignored. */
export function joinOutlineRuns(runs: readonly Position[][], toleranceM = JOIN_TOLERANCE_M): OutlineChain[] {
  const usable = runs.filter((r) => r.length >= 2);
  const first = usable[0]?.[0];
  if (!first) return [];
  const frame = new LocalFrame(first[0]!, first[1]!);
  const local = (p: Position) => frame.toLocal(p[0]!, p[1]!);
  const near = (a: Position, b: Position) => {
    const [ax, ay] = local(a);
    const [bx, by] = local(b);
    return Math.hypot(ax - bx, ay - by) <= toleranceM;
  };
  const dist = (a: Position, b: Position) => {
    const [ax, ay] = local(a);
    const [bx, by] = local(b);
    return Math.hypot(ax - bx, ay - by);
  };

  const used = new Array<boolean>(usable.length).fill(false);
  /** The unused run with an end nearest to p, within tolerance, turned so that end comes first. */
  const takeNear = (p: Position): Position[] | null => {
    let best = -1;
    let bestD = Infinity;
    let reverse = false;
    usable.forEach((r, i) => {
      if (used[i]) return;
      const d0 = dist(p, r[0]!);
      const d1 = dist(p, r[r.length - 1]!);
      if (d0 < bestD) [best, bestD, reverse] = [i, d0, false];
      if (d1 < bestD) [best, bestD, reverse] = [i, d1, true];
    });
    if (best < 0 || bestD > toleranceM) return null;
    used[best] = true;
    const r = usable[best]!;
    return reverse ? [...r].reverse() : [...r];
  };

  const chains: Position[][] = [];
  for (let i = 0; i < usable.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const chain = [...usable[i]!];
    const ringDone = () => chain.length >= 4 && near(chain[0]!, chain[chain.length - 1]!);
    // Grow at the tail, then at the head, until nothing more joins.
    for (let next = ringDone() ? null : takeNear(chain[chain.length - 1]!); next; next = ringDone() ? null : takeNear(chain[chain.length - 1]!)) {
      chain.push(...next.slice(1));
    }
    for (let next = ringDone() ? null : takeNear(chain[0]!); next; next = ringDone() ? null : takeNear(chain[0]!)) {
      chain.unshift(...next.slice(1).reverse());
    }
    chains.push(chain);
  }

  const out: OutlineChain[] = chains.map((points) => {
    const closed = points.length >= 4 && near(points[0]!, points[points.length - 1]!);
    return { points: closed ? points.slice(0, -1) : points, closed, hole: false };
  });
  // A closed ring inside an odd number of other closed rings is a hole.
  const rings = out.filter((c) => c.closed).map((c) => c.points.flatMap(local));
  for (const c of out) {
    if (!c.closed) continue;
    const own = c.points.flatMap(local);
    const others = rings.filter((r) => r.length !== own.length || r.some((v, k) => v !== own[k]));
    const [x, y] = local(c.points[0]!);
    // A point of a ring lies on that ring; nudge it a hair toward the ring's middle so it is tested inside or outside cleanly.
    const [cx, cy] = centroidOf(own);
    const px = x + (cx - x) * 1e-4;
    const py = y + (cy - y) * 1e-4;
    c.hole = insideRings(others, px, py);
  }
  return out;
}

function centroidOf(flat: readonly number[]): [number, number] {
  let x = 0;
  let y = 0;
  const n = flat.length >> 1;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i]!;
    y += flat[i + 1]!;
  }
  return [x / n, y / n];
}
