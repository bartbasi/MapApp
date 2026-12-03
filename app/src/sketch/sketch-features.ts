// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A placed sketch as map features, for a style layer the screens will add:
// - outline: the figure's lines (a closed ring when the figure closes);
// - gap: from the end of the last line back to the start, when the
//   description as written does not close;
// - tie: from where the description commences to its point of beginning;
// - corner: a mark at each corner;
// - label: each side's length in feet, level at the side's middle, by the
//   app's one formatter and the same rules as a parcel's side labels
//   (parcels/dimension-features.ts): shown from the zoom at which the side
//   can hold it, longer sides placed first;
// - title: "Sketch" or "Sketch: <name>", in the middle of the figure, so a
//   sketch is never taken for county property lines;
// - mark: where the user marked the ground (the anchor, a second point, a
//   spot pointed at, or a section's corners);
// - target: where a point being marked would snap to.
// Every feature carries the id of its sketch, so several sketches can share
// one map source and a tap can tell which was touched, and whether it is a
// preview (drawn fainter, before its corner is marked).

import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { labelWidthPx, middleOf, showFromZoom, zoomForPixels } from '../parcels/dimension-features';
import { sideLabel } from '../parcels/dimension-text';
import { LocalFrame } from '../parcels/local-frame';
import { METERS_PER_FOOT } from './calls';
import type { MarkRole, PlacedSketch } from './place-sketch';
import { sketchMapLabel } from './sketch-text';

export type SketchPart = 'outline' | 'gap' | 'tie' | 'corner' | 'label' | 'title' | 'mark' | 'target';

export interface SketchProps {
  part: SketchPart;
  /** The sketch's id. */
  sketch?: string;
  /** A preview, before the corner is marked. */
  preview?: boolean;
  /** mark: what the user marked there. */
  role?: MarkRole;
  /** target: a property corner or a property line. */
  snap?: 'corner' | 'line';
  /** label and title: the words. */
  text?: string;
  /** label and corner: the whole zoom from which it shows. */
  minzoom?: number;
  /** label: longer sides are placed first. */
  sort?: number;
}

export type SketchData = FeatureCollection<Geometry, SketchProps>;

export const EMPTY_SKETCH: SketchData = { type: 'FeatureCollection', features: [] };

/** The pixels of clear line a corner mark wants on each side before it shows (as for parcel corners). */
const CORNER_PX = 14;

function chordM(points: readonly (readonly [number, number])[]): number {
  const a = points[0]!;
  const b = points[points.length - 1]!;
  const f = new LocalFrame(a[0], a[1]);
  const [x, y] = f.toLocal(b[0], b[1]);
  return Math.hypot(x, y);
}

export interface SketchFeatureOptions {
  /** The sketch's id, put on every feature. */
  id?: string;
  /** Draw it as a preview: fainter, and with no marks. */
  preview?: boolean;
}

export function sketchFeatures(s: PlacedSketch | null, opts: SketchFeatureOptions = {}): SketchData {
  if (!s) return EMPTY_SKETCH;
  const features: Feature<Geometry, SketchProps>[] = [];
  const tag = (props: SketchProps): SketchProps => ({ ...props, ...(opts.id !== undefined ? { sketch: opts.id } : {}), ...(opts.preview ? { preview: true } : {}) });
  const line = (part: SketchPart, coords: readonly (readonly [number, number])[]) =>
    features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords.map((p) => [p[0], p[1]]) }, properties: tag({ part }) });
  const point = (p: readonly [number, number], props: SketchProps) =>
    features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p[0], p[1]] }, properties: tag(props) });

  line('outline', s.outline);
  if (s.gap) line('gap', s.gap);
  if (s.tieLine) line('tie', s.tieLine);

  s.sides.forEach((side) => {
    const at = middleOf(side.points);
    const text = sideLabel(side.lengthFt * METERS_PER_FOOT, false);
    const span = chordM(side.points);
    point(at, { part: 'label', text, minzoom: showFromZoom(zoomForPixels(span, labelWidthPx(text) + 12, at[1])), sort: -Math.round(side.lengthFt) });
  });
  s.corners.forEach((c, i) => {
    const n = s.sides.length;
    const before = s.sides[(i + n - 1) % n];
    const after = s.sides[i];
    const shorter = Math.min(before ? chordM(before.points) : Infinity, after ? chordM(after.points) : Infinity);
    point(c, { part: 'corner', minzoom: showFromZoom(zoomForPixels(shorter, CORNER_PX, c[1])) });
  });

  let cx = 0;
  let cy = 0;
  for (const c of s.corners) {
    cx += c[0];
    cy += c[1];
  }
  if (s.corners.length > 0) point([cx / s.corners.length, cy / s.corners.length], { part: 'title', text: sketchMapLabel(s.name) });
  if (!opts.preview) for (const m of s.marks) point(m.at, { part: 'mark', role: m.role });
  return { type: 'FeatureCollection', features };
}

/** Where a point being marked would snap to. */
export function targetFeature(at: readonly [number, number], snap: 'corner' | 'line' | null = null): Feature<Geometry, SketchProps> {
  return { type: 'Feature', geometry: { type: 'Point', coordinates: [at[0], at[1]] }, properties: { part: 'target', ...(snap ? { snap } : {}) } };
}

/** Several sketches, and any extra features, in one collection for the map's one source. */
export function combineSketches(parts: readonly SketchData[], extra: readonly Feature<Geometry, SketchProps>[] = []): SketchData {
  return { type: 'FeatureCollection', features: [...parts.flatMap((p) => p.features), ...extra] };
}
