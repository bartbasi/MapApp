// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// From a saved sketch to its lines on the ground: the figure in the plane
// (from the calls, or from a shape), as written or adjusted, turned and put
// on its anchor, with its closure and how far off it may be. Aliquot parts
// are drawn straight from their section corners.

import type { LngLatPair } from '../geo/ground';
import { aliquotPart } from './aliquot';
import { METERS_PER_FOOT, SQ_FT_PER_ACRE, type Call } from './calls';
import { closureVerdict, type ClosureVerdict } from './closure';
import { geodesicInverse } from './geodesic';
import { fitTwoPoints, placePoint, type Placement, type TwoPointFit } from './place';
import type { CornerRef, GroundPoint, SavedSketch, SketchSource } from './saved-sketch';
import { fourSidedCalls, rectangleCalls } from './shapes';
import { compassAdjust, legPoints, walkCalls, type Closure, type Traverse, type XY } from './traverse';
import { sketchUncertainty, TAPPED_POINT_ACCURACY_M, type Uncertainty } from './uncertainty';

/** The figure in the plane, in feet, with the point of beginning at the origin. */
export interface SketchFigure {
  calls: Call[];
  ties: Call[];
  asWritten: Traverse;
  adjusted: Traverse;
  /** From the commencement point to the point of beginning; empty when the description has no tie calls. */
  tiePoints: XY[];
}

/** The figure of a source that is drawn from calls; null for an aliquot part or a shape that cannot be drawn. */
export function sketchFigure(source: SketchSource): SketchFigure | null {
  let calls: Call[];
  let ties: Call[] = [];
  if (source.kind === 'description') {
    calls = source.calls;
    ties = source.ties;
  } else if (source.kind === 'rectangle' || source.kind === 'four-sided') {
    const made = source.kind === 'rectangle' ? rectangleCalls(source.rectangle) : fourSidedCalls(source.fourSided);
    if (!made.ok) return null;
    calls = made.calls;
  } else return null;
  const asWritten = walkCalls(calls);
  let tiePoints: XY[] = [];
  if (ties.length > 0) {
    const tie = walkCalls(ties);
    const end = tie.points[tie.points.length - 1]!;
    tiePoints = tie.points.map((p) => [p[0] - end[0], p[1] - end[1]] as const);
  }
  return { calls, ties, asWritten, adjusted: compassAdjust(asWritten), tiePoints };
}

/** A corner of the figure in the plane. */
export function cornerXY(fig: SketchFigure, t: Traverse, ref: CornerRef): XY | null {
  if (ref === 'commencement') return fig.tiePoints[0] ?? null;
  return ref >= 0 && ref < t.legs.length ? t.points[ref]! : null;
}

export interface PlacedSide {
  /** Along the side, both ends included; many points for a curve. */
  points: LngLatPair[];
  /** The description's length (times the scale, if stretched), in feet; the arc for a curve. */
  lengthFt: number;
  curve: boolean;
}

/** What the user marked: the anchor corner, a second corner, a spot pointed at to set the direction, or a section's corner. */
export type MarkRole = 'anchor' | 'second' | 'aim' | 'section-corner';

export interface PlacedSketch {
  name: string;
  kind: SketchSource['kind'];
  /** Which figure is drawn. */
  figure: 'as-written' | 'adjusted' | 'aliquot';
  /** The outline in order with the points along curves; the first point is repeated at the end when the figure closes. */
  outline: LngLatPair[];
  closed: boolean;
  corners: LngLatPair[];
  sides: PlacedSide[];
  /** From the end of the walk back to its start, when the figure as written does not close. */
  gap: [LngLatPair, LngLatPair] | null;
  /** From the commencement point to the point of beginning. */
  tieLine: LngLatPair[] | null;
  /** The points the user marked on the ground: the anchor and any second point, or a section's four corners. */
  marks: { at: LngLatPair; role: MarkRole }[];
  fit: TwoPointFit | null;
  /** With no second corner: the turn that points the figure at the spot the user aimed at. Its distances mean nothing: an aim sets a direction only. */
  aimFit: TwoPointFit | null;
  rotationDeg: number;
  scale: number;
  /** The closure of the description as written, and its verdict; null for a shape or an aliquot part. */
  closure: Closure | null;
  verdict: ClosureVerdict | null;
  areaSqFt: number;
  uncertainty: Uncertainty;
}

export type PlaceProblem =
  | 'not-placed'
  | 'shape-cannot-be-drawn'
  | 'corner-not-in-figure'
  | 'second-point-on-anchor'
  /** A shape whose direction is to be set on the ground, with no aim and no second corner yet. */
  | 'direction-not-set'
  /** The spot pointed at is where the anchor is. */
  | 'aim-on-anchor'
  | 'aliquot-corners-out-of-order'
  | 'aliquot-strip-too-large'
  | 'aliquot-steps-mismatch';

/** A gap shorter than this is drawn as closed: a hundredth of a foot is far below what a map can show. */
const CLOSED_FT = 0.01;

const accuracyOf = (p: GroundPoint) => p.accuracyM ?? TAPPED_POINT_ACCURACY_M;
const pairOf = (p: GroundPoint): LngLatPair => [p.lng, p.lat];

function placeAliquot(s: SavedSketch & { source: { kind: 'aliquot' } }): { ok: true; placed: PlacedSketch } | { ok: false; problem: PlaceProblem } {
  const src = s.source;
  const got = aliquotPart({ ne: pairOf(src.corners.ne), nw: pairOf(src.corners.nw), sw: pairOf(src.corners.sw), se: pairOf(src.corners.se) }, src.steps, src.outer);
  if (!got.ok) {
    const k = got.problem.kind;
    return { ok: false, problem: k === 'corners-out-of-order' ? 'aliquot-corners-out-of-order' : k === 'strip-too-large' ? 'aliquot-strip-too-large' : 'aliquot-steps-mismatch' };
  }
  const part = got.part;
  const ring = part.ring;
  // Each drawn corner is an average of the given corners, so it is off by no more than the worst of them.
  const worst = Math.max(...Object.values(src.corners).map(accuracyOf));
  const uncertainty = sketchUncertainty({ anchorAccuracyM: worst, second: null, scaled: false, misclosureFt: 0, distancesFt: ring.map(() => 0), turnAllowanceDeg: 0 });
  const sides: PlacedSide[] = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    return { points: [p, q], lengthFt: groundFt(p, q), curve: false };
  });
  return {
    ok: true,
    placed: {
      name: s.name,
      kind: 'aliquot',
      figure: 'aliquot',
      outline: [...ring, ring[0]!],
      closed: true,
      corners: ring,
      sides,
      gap: null,
      tieLine: null,
      marks: [src.corners.ne, src.corners.nw, src.corners.sw, src.corners.se].map((p) => ({ at: pairOf(p), role: 'section-corner' as const })),
      fit: null,
      aimFit: null,
      rotationDeg: 0,
      scale: 1,
      closure: null,
      verdict: null,
      areaSqFt: part.areaAcres * SQ_FT_PER_ACRE,
      uncertainty,
    },
  };
}

function groundFt(a: LngLatPair, b: LngLatPair): number {
  return geodesicInverse(a, b).distanceM / METERS_PER_FOOT;
}

/** A shape whose direction was not typed: it is set on the ground, by an aim or a second corner. */
export function directionOnGround(source: SketchSource): boolean {
  return (source.kind === 'rectangle' && source.rectangle.frontBearingDeg === null) || (source.kind === 'four-sided' && source.fourSided.frontBearingDeg === null);
}

/** Puts a saved sketch on the ground. */
export function placeSketch(s: SavedSketch): { ok: true; placed: PlacedSketch } | { ok: false; problem: PlaceProblem } {
  if (s.source.kind === 'aliquot') return placeAliquot(s as SavedSketch & { source: { kind: 'aliquot' } });
  if (!s.placement) return { ok: false, problem: 'not-placed' };
  const fig = sketchFigure(s.source);
  if (!fig) return { ok: false, problem: 'shape-cannot-be-drawn' };
  const t = s.options.figure === 'adjusted' ? fig.adjusted : fig.asWritten;
  const pl = s.placement;
  const anchorXY = cornerXY(fig, t, pl.anchor.corner);
  if (!anchorXY) return { ok: false, problem: 'corner-not-in-figure' };
  let rotationDeg = pl.rotationDeg;
  let scale = 1;
  let fit: TwoPointFit | null = null;
  let aimFit: TwoPointFit | null = null;
  if (pl.second) {
    const secondXY = cornerXY(fig, t, pl.second.corner);
    if (!secondXY) return { ok: false, problem: 'corner-not-in-figure' };
    fit = fitTwoPoints(anchorXY, secondXY, pairOf(pl.anchor.at), pairOf(pl.second.at));
    if (!fit) return { ok: false, problem: 'second-point-on-anchor' };
    rotationDeg = fit.rotationDeg;
    if (s.options.scaleToSecond) scale = fit.scaleToFit;
  } else if (pl.aim) {
    const towardXY = cornerXY(fig, t, pl.aim.toward);
    if (!towardXY) return { ok: false, problem: 'corner-not-in-figure' };
    aimFit = fitTwoPoints(anchorXY, towardXY, pairOf(pl.anchor.at), pairOf(pl.aim.at));
    if (!aimFit) return { ok: false, problem: 'aim-on-anchor' };
    rotationDeg = aimFit.rotationDeg;
  } else if (directionOnGround(s.source)) return { ok: false, problem: 'direction-not-set' };
  const placement: Placement = { anchorXY, anchorAt: pairOf(pl.anchor.at), rotationDeg, scale };
  const put = (p: XY) => placePoint(p, placement);

  const sides: PlacedSide[] = t.legs.map((leg) => ({ points: legPoints(leg).map(put), lengthFt: leg.lengthFt * scale, curve: leg.call.kind === 'curve' }));
  const corners = t.points.slice(0, t.legs.length).map(put);
  const closed = t.closure.gapFt < CLOSED_FT;
  const outline: LngLatPair[] = [];
  sides.forEach((side, i) => outline.push(...(i === 0 ? side.points : side.points.slice(1))));
  if (closed) outline[outline.length - 1] = outline[0]!;
  const gap: PlacedSketch['gap'] = closed ? null : [put(t.points[t.points.length - 1]!), put(t.points[0]!)];
  const tieLine = fig.tiePoints.length > 0 ? fig.tiePoints.map(put) : null;

  const distancesFt = t.points.slice(0, t.legs.length).map((p) => Math.hypot(p[0] - anchorXY[0], p[1] - anchorXY[1]) * scale);
  // A spot pointed at fixes the direction as a second corner does, from the two points' accuracies and how far apart they are.
  const directionPoint = pl.second && fit ? { accuracyM: accuracyOf(pl.second.at), baselineFt: fit.groundDistanceFt } : pl.aim && aimFit ? { accuracyM: accuracyOf(pl.aim.at), baselineFt: aimFit.groundDistanceFt } : null;
  const uncertainty = sketchUncertainty({
    anchorAccuracyM: accuracyOf(pl.anchor.at),
    second: directionPoint,
    scaled: scale !== 1,
    misclosureFt: fig.asWritten.closure.gapFt,
    distancesFt,
    turnAllowanceDeg: s.options.turnAllowanceDeg,
  });
  const isDescription = s.source.kind === 'description';
  return {
    ok: true,
    placed: {
      name: s.name,
      kind: s.source.kind,
      figure: s.options.figure,
      outline,
      closed,
      corners,
      sides,
      gap,
      tieLine,
      marks: [
        { at: placement.anchorAt, role: 'anchor' as const },
        ...(pl.second ? [{ at: pairOf(pl.second.at), role: 'second' as const }] : pl.aim ? [{ at: pairOf(pl.aim.at), role: 'aim' as const }] : []),
      ],
      fit,
      aimFit: pl.second ? null : aimFit,
      rotationDeg,
      scale,
      closure: isDescription ? fig.asWritten.closure : null,
      verdict: isDescription ? closureVerdict(fig.asWritten) : null,
      areaSqFt: t.areaSqFt * scale * scale,
      uncertainty,
    },
  };
}
