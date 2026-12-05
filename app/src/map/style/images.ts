// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The small images the style uses: the hatch over closed and restricted
// public land, and the route number shields. Drawn here pixel by pixel, so
// there is no sprite file to fetch and nothing to keep in step with it. The
// map adds an image the first time the style asks for it (map-view.ts).

import { WAYPOINT_TYPES, type WaypointType } from '../../waypoints/waypoint';
import { dimensionPalette as dim, floodPalette as fl, positionPalette as pos, publicLandStyle as pl, relationPalette as rel, shieldPalette as sh, sketchPalette as sk, waypointPalette as wp } from './palette';
import { GLYPH_GRID, WAYPOINT_GLYPHS, glyphDistance } from './waypoint-glyphs';

export const IMAGE_HATCH_CLOSED = 'pl-hatch-closed';
export const IMAGE_HATCH_RESTRICTED = 'pl-hatch-restricted';
export const IMAGE_SHIELD_MAJOR = 'shield-major';
export const IMAGE_SHIELD_COUNTY = 'shield-county';
export const IMAGE_POSITION_HEADING = 'position-heading';
export const IMAGE_PARCEL_TICK = 'parcel-tick';
export const IMAGE_LABEL_PILL = 'label-pill';
export const IMAGE_LABEL_PILL_DARK = 'label-pill-dark';
export const IMAGE_CORNER_MARK = 'corner-mark';
export const IMAGE_POSITION_KEEPOUT = 'position-keepout';
export const IMAGE_FLOOD_FLOODWAY = 'flood-floodway';
export const IMAGE_FLOOD_HIGH = 'flood-high';
export const IMAGE_FLOOD_MODERATE = 'flood-moderate';
export const IMAGE_FLOOD_UNDETERMINED = 'flood-undetermined';
export const IMAGE_SKETCH_PILL = 'sketch-pill';
export const IMAGE_SKETCH_CORNER = 'sketch-corner';
export const IMAGE_SKETCH_MARK = 'sketch-mark';
export const IMAGE_SKETCH_AIM = 'sketch-aim';

/** The picture inside a waypoint's pin: white, or dark on a light pin. */
export function waypointGlyphImage(type: WaypointType, dark: boolean): string {
  return `waypoint-${type}${dark ? '-dark' : ''}`;
}
const WAYPOINT_GLYPH_IMAGES = WAYPOINT_TYPES.flatMap((t) => [waypointGlyphImage(t, false), waypointGlyphImage(t, true)]);

/** Every image the style may ask for. */
export const STYLE_IMAGE_IDS = [
  IMAGE_HATCH_CLOSED,
  IMAGE_HATCH_RESTRICTED,
  IMAGE_SHIELD_MAJOR,
  IMAGE_SHIELD_COUNTY,
  IMAGE_POSITION_HEADING,
  IMAGE_PARCEL_TICK,
  IMAGE_LABEL_PILL,
  IMAGE_LABEL_PILL_DARK,
  IMAGE_CORNER_MARK,
  IMAGE_POSITION_KEEPOUT,
  IMAGE_FLOOD_FLOODWAY,
  IMAGE_FLOOD_HIGH,
  IMAGE_FLOOD_MODERATE,
  IMAGE_FLOOD_UNDETERMINED,
  IMAGE_SKETCH_PILL,
  IMAGE_SKETCH_CORNER,
  IMAGE_SKETCH_MARK,
  IMAGE_SKETCH_AIM,
  ...WAYPOINT_GLYPH_IMAGES,
] as readonly string[];

export interface StyleImage {
  data: { width: number; height: number; data: Uint8ClampedArray };
  options: {
    pixelRatio: number;
    stretchX?: [number, number][];
    stretchY?: [number, number][];
    content?: [number, number, number, number];
  };
}

type Rgba = [number, number, number, number];

function rgb(hex: string, alpha = 1): Rgba {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha];
}

/** Paints `top` over `bottom` (straight alpha, 0 to 1). */
function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top[3] + bottom[3] * (1 - top[3]);
  if (a === 0) return [0, 0, 0, 0];
  const mix = (i: number) => (top[i]! * top[3] + bottom[i]! * bottom[3] * (1 - top[3])) / a;
  return [mix(0), mix(1), mix(2), a];
}

function image(width: number, height: number, pixel: (x: number, y: number) => Rgba) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixel(x + 0.5, y + 0.5);
      const i = (y * width + x) * 4;
      // Premultiplied colors are not expected by addImage: store straight alpha.
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = Math.round(a * 255);
    }
  }
  return { width, height, data };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * A diagonal hatch that tiles without seams: a dark line with a light line
 * beside it, so it shows on the pale map and on dark imagery alike.
 * `spacing` is the gap between lines in screen pixels.
 */
function hatch(spacing: number, ratio: number): StyleImage {
  // Whole screen pixels per tile, so the tile is the same at every pixel ratio.
  const size = Math.round(spacing * Math.SQRT2) * ratio;
  const dark = rgb(pl.hatchDark, pl.hatchDarkOpacity);
  const light = rgb(pl.hatchLight, pl.hatchLightOpacity);
  const darkW = 1.3 * Math.SQRT2 * ratio;
  const lightW = 1.0 * Math.SQRT2 * ratio;
  const data = image(size, size, (x, y) => {
    const d = (x + y) % size;
    // Soft edges, about one pixel wide.
    const inDark = clamp01(Math.min(d + 0.5, darkW - d + 0.5));
    const inLight = clamp01(Math.min(d - darkW + 0.5, darkW + lightW - d + 0.5));
    return over([...dark.slice(0, 3), dark[3] * inDark] as Rgba, [...light.slice(0, 3), light[3] * inLight] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/** A rounded rectangle that stretches to fit its text. */
function shield(fill: string, border: string, ratio: number): StyleImage {
  const w = 20 * ratio;
  const h = 20 * ratio;
  const r = 4 * ratio;
  const bw = 1.5 * ratio;
  const f = rgb(fill);
  const b = rgb(border);
  const data = image(w, h, (x, y) => {
    // Signed distance to the rounded rectangle's edge, inset by half a pixel.
    const qx = Math.abs(x - w / 2) - (w / 2 - 0.5 - r);
    const qy = Math.abs(y - h / 2) - (h / 2 - 0.5 - r);
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    const outer = clamp01(0.5 - d);
    const inner = clamp01(0.5 - (d + bw));
    const c = over([...f.slice(0, 3), inner] as Rgba, [...b.slice(0, 3), outer] as Rgba);
    return c;
  });
  const s = (a: number, z: number): [number, number] => [a * ratio, z * ratio];
  return {
    data,
    options: { pixelRatio: ratio, stretchX: [s(6, 14)], stretchY: [s(6, 14)], content: [5 * ratio, 4 * ratio, 15 * ratio, 16 * ratio] },
  };
}

/**
 * The heading wedge: a fan pointing straight up from the image's center,
 * strongest near the dot and fading outward, with a pale rim so it shows on
 * dark imagery. The map turns it to the heading.
 */
function headingWedge(ratio: number): StyleImage {
  const size = 96 * ratio;
  const c = size / 2;
  const outer = 44 * ratio;
  const halfAngle = (32 * Math.PI) / 180;
  const fill = rgb(pos.wedge);
  const rim = rgb(pos.wedgeRim);
  const rimW = 1.4 * ratio;
  const data = image(size, size, (x, y) => {
    const dx = x - c;
    const dy = c - y;
    const r = Math.hypot(dx, dy);
    // Distance in pixels outside the fan's straight sides and its round end.
    const angle = Math.abs(Math.atan2(dx, dy));
    const side = angle <= halfAngle ? -r * Math.sin(halfAngle - angle) : r * Math.sin(Math.min(angle - halfAngle, Math.PI / 2));
    const d = Math.max(side, r - outer);
    const inside = clamp01(0.5 - d);
    if (inside === 0) return [0, 0, 0, 0];
    const fade = 0.92 - 0.6 * clamp01(r / outer);
    const onRim = clamp01(0.5 - Math.abs(d + rimW / 2) + rimW / 2) * clamp01(r / (12 * ratio));
    return over([...rim.slice(0, 3), 0.75 * onRim * inside] as Rgba, [...fill.slice(0, 3), fade * inside] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/**
 * The tick where the connector meets the property line: a short bar lying
 * east to west, in the connector's blue with a white rim. The map turns it to
 * lie along the line.
 */
function tick(ratio: number): StyleImage {
  const w = 24 * ratio;
  const h = 10 * ratio;
  const halfLen = 10 * ratio;
  const halfThick = 1.8 * ratio;
  const rimW = 1.6 * ratio;
  const core = rgb(rel.tick);
  const rim = rgb(rel.tickRim);
  const data = image(w, h, (x, y) => {
    // Distance outside a rounded bar centered in the image.
    const qx = Math.max(Math.abs(x - w / 2) - (halfLen - halfThick), 0);
    const d = Math.hypot(qx, Math.abs(y - h / 2)) - halfThick;
    const inCore = clamp01(0.5 - d);
    const inRim = clamp01(0.5 - (d - rimW));
    return over([...core.slice(0, 3), inCore] as Rgba, [...rim.slice(0, 3), inRim] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/**
 * A pill that stretches round a length label: a rounded box with a firm
 * edge, so the number reads over the pale map and dark imagery alike.
 */
function pill(fill: string, border: string, ratio: number): StyleImage {
  const w = 24 * ratio;
  const h = 20 * ratio;
  const r = 7 * ratio;
  const bw = 1.6 * ratio;
  const f = rgb(fill);
  const b = rgb(border);
  const data = image(w, h, (x, y) => {
    const qx = Math.abs(x - w / 2) - (w / 2 - 0.5 - r);
    const qy = Math.abs(y - h / 2) - (h / 2 - 0.5 - r);
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    return over([...f.slice(0, 3), clamp01(0.5 - (d + bw))] as Rgba, [...b.slice(0, 3), clamp01(0.5 - d)] as Rgba);
  });
  const s = (a: number, z: number): [number, number] => [a * ratio, z * ratio];
  return { data, options: { pixelRatio: ratio, stretchX: [s(8, 16)], stretchY: [s(8, 12)], content: [6 * ratio, 3 * ratio, 18 * ratio, 17 * ratio] } };
}

/**
 * Where a corner pin may be: a small diamond, white with a dark edge. It
 * differs in shape from the round position marker and the round measuring
 * points.
 */
function cornerMark(ratio: number): StyleImage {
  const size = 16 * ratio;
  const c = size / 2;
  const half = 5.6 * ratio;
  const edge = 1.8 * ratio;
  const fill = rgb(dim.cornerFill);
  const rim = rgb(dim.cornerEdge);
  const data = image(size, size, (x, y) => {
    // Distance outside a diamond (a square turned 45 degrees).
    const d = (Math.abs(x - c) + Math.abs(y - c) - half) / Math.SQRT2;
    return over([...fill.slice(0, 3), clamp01(0.5 - (d + edge))] as Rgba, [...rim.slice(0, 3), clamp01(0.5 - d)] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/**
 * An image with nothing in it, the size of the clear space kept round the
 * position marker. The map's label placement treats it as taken, so no
 * label is placed over the marker (D26).
 */
function keepout(ratio: number): StyleImage {
  const size = pos.keepoutSize * ratio;
  return { data: image(size, size, () => [0, 0, 0, 0]), options: { pixelRatio: ratio } };
}

/**
 * A hatch running down to the right (the other way from public land's), a
 * dark ink line with a white line beside it. Used for the floodway and, in
 * grey and sparser, for zone D.
 */
function downHatch(spacing: number, ink: string, inkWidth: number, inkOpacity: number, lightWidth: number, lightOpacity: number, ratio: number): StyleImage {
  const size = Math.round(spacing * Math.SQRT2) * ratio;
  const dark = rgb(ink, inkOpacity);
  const light = rgb(fl.light, lightOpacity);
  const darkW = inkWidth * Math.SQRT2 * ratio;
  const lightW = lightWidth * Math.SQRT2 * ratio;
  const data = image(size, size, (x, y) => {
    const d = (((x - y) % size) + size) % size;
    const inDark = clamp01(Math.min(d + 0.5, darkW - d + 0.5));
    const inLight = clamp01(Math.min(d - darkW + 0.5, darkW + lightW - d + 0.5));
    return over([...dark.slice(0, 3), dark[3] * inDark] as Rgba, [...light.slice(0, 3), light[3] * inLight] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/**
 * High risk: short level strokes, like ripples on water, one per cell and
 * staggered by half a cell from row to row. Each is a dark stroke with a
 * white stroke just under it.
 */
function ripples(ratio: number): StyleImage {
  const w = fl.rippleCellW * ratio;
  const h = fl.rippleCellH * 2 * ratio;
  const len = fl.rippleLength * ratio;
  const half = (fl.rippleInkWidth * ratio) / 2;
  const lightHalf = 0.55 * ratio;
  const ink = rgb(fl.ink, fl.rippleInkOpacity);
  const light = rgb(fl.light, fl.rippleLightOpacity);
  // Stroke centres: [x start, y] in the tile, two rows.
  const strokes: [number, number][] = [
    [2 * ratio, 3.5 * ratio],
    [2 * ratio + w / 2, 3.5 * ratio + h / 2],
  ];
  const data = image(w, h, (x, y) => {
    let inInk = 0;
    let inLight = 0;
    for (const [sx, sy] of strokes) {
      for (const shift of [-w, 0, w]) {
        // A capsule from (sx, sy) to (sx + len, sy), its middle lifted a little, like a ripple's crest.
        const t = Math.min(1, Math.max(0, (x - sx - shift) / len));
        const cy = sy - Math.sin(t * Math.PI) * 1.1 * ratio;
        const qx = Math.max(sx + shift - x, 0, x - (sx + shift + len));
        const dInk = Math.hypot(qx, y - cy) - half;
        const dLight = Math.hypot(qx, y - (cy + half + lightHalf + 0.2 * ratio)) - lightHalf;
        inInk = Math.max(inInk, clamp01(0.5 - dInk));
        inLight = Math.max(inLight, clamp01(0.5 - dLight));
      }
    }
    return over([...ink.slice(0, 3), ink[3] * inInk] as Rgba, [...light.slice(0, 3), light[3] * inLight] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/** Moderate risk: sparse dots, two per cell on a diagonal, each a dark dot in a white ring. */
function dots(ratio: number): StyleImage {
  const size = fl.dotCell * ratio;
  const r = fl.dotRadius * ratio;
  const ring = 0.9 * ratio;
  const ink = rgb(fl.ink, fl.dotInkOpacity);
  const light = rgb(fl.light, fl.dotLightOpacity);
  const centres: [number, number][] = [
    [size / 4, size / 4],
    [(3 * size) / 4, (3 * size) / 4],
  ];
  const data = image(size, size, (x, y) => {
    let d = Infinity;
    for (const [cx, cy] of centres) d = Math.min(d, Math.hypot(x - cx, y - cy));
    const inInk = clamp01(0.5 - (d - r));
    const inLight = clamp01(0.5 - (d - r - ring));
    return over([...ink.slice(0, 3), ink[3] * inInk] as Rgba, [...light.slice(0, 3), light[3] * inLight] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/**
 * A sketch's corner: a small cyan square with a dark edge, set square to the
 * screen. It differs in shape and colour from a parcel's white diamond and
 * the measuring tool's round points.
 */
function sketchCorner(ratio: number): StyleImage {
  const size = 14 * ratio;
  const c = size / 2;
  const half = 4.4 * ratio;
  const edge = 1.6 * ratio;
  const fill = rgb(sk.rail);
  const rim = rgb(sk.edge);
  const data = image(size, size, (x, y) => {
    const d = Math.max(Math.abs(x - c), Math.abs(y - c)) - half;
    return over([...fill.slice(0, 3), clamp01(0.5 - (d + edge))] as Rgba, [...rim.slice(0, 3), clamp01(0.5 - d)] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/**
 * A point the user marked: a white ring on a dark ring round the spot,
 * open in the middle so the corner square or the position marker shows
 * through. Dashed for a spot pointed at, which is not a corner.
 */
function sketchMark(ratio: number, dashed: boolean): StyleImage {
  const size = 30 * ratio;
  const c = size / 2;
  const r = 10 * ratio;
  const white = 2.6 * ratio;
  const dark = 1.4 * ratio;
  const ring = rgb(sk.markRing);
  const rim = rgb(sk.edge);
  const data = image(size, size, (x, y) => {
    const dist = Math.hypot(x - c, y - c);
    if (dashed) {
      // Eight dashes round the ring.
      const a = (Math.atan2(y - c, x - c) + Math.PI) / (2 * Math.PI);
      if ((a * 8) % 1 > 0.6) return [0, 0, 0, 0];
    }
    const inWhite = clamp01(0.5 - (Math.abs(dist - r) - white / 2));
    const inDark = clamp01(0.5 - (Math.abs(dist - r) - white / 2 - dark));
    return over([...ring.slice(0, 3), inWhite] as Rgba, [...rim.slice(0, 3), inDark] as Rgba);
  });
  return { data, options: { pixelRatio: ratio } };
}

/** A waypoint type's picture (waypoint-glyphs.ts), in one ink, on a clear ground. */
function waypointGlyph(type: WaypointType, dark: boolean, ratio: number): StyleImage {
  const size = wp.glyphSize * ratio;
  const unit = size / GLYPH_GRID;
  const ink = rgb(dark ? wp.glyphDark : wp.glyphLight);
  const parts = WAYPOINT_GLYPHS[type];
  const data = image(size, size, (x, y) => {
    const d = glyphDistance(parts, x / unit, y / unit) * unit;
    return [ink[0], ink[1], ink[2], clamp01(0.5 - d)];
  });
  return { data, options: { pixelRatio: ratio } };
}

/** The image the style asks for, drawn for the screen's pixel ratio, or null if the name is unknown. */
export function styleImage(id: string, pixelRatio = 2): StyleImage | null {
  const ratio = Math.max(1, Math.min(4, Math.round(pixelRatio)));
  switch (id) {
    case IMAGE_HATCH_CLOSED:
      return hatch(pl.hatchClosedSpacing, ratio);
    case IMAGE_HATCH_RESTRICTED:
      return hatch(pl.hatchRestrictedSpacing, ratio);
    case IMAGE_SHIELD_MAJOR:
      return shield(sh.major, sh.majorBorder, ratio);
    case IMAGE_SHIELD_COUNTY:
      return shield(sh.county, sh.countyBorder, ratio);
    case IMAGE_POSITION_HEADING:
      return headingWedge(ratio);
    case IMAGE_PARCEL_TICK:
      return tick(ratio);
    case IMAGE_LABEL_PILL:
      return pill(dim.pillFill, dim.pillEdge, ratio);
    case IMAGE_LABEL_PILL_DARK:
      return pill(dim.measurePillFill, dim.measurePillEdge, ratio);
    case IMAGE_CORNER_MARK:
      return cornerMark(ratio);
    case IMAGE_POSITION_KEEPOUT:
      return keepout(ratio);
    case IMAGE_FLOOD_FLOODWAY:
      return downHatch(fl.floodwaySpacing, fl.ink, fl.floodwayInkWidth, fl.floodwayInkOpacity, fl.floodwayLightWidth, fl.floodwayLightOpacity, ratio);
    case IMAGE_FLOOD_HIGH:
      return ripples(ratio);
    case IMAGE_FLOOD_MODERATE:
      return dots(ratio);
    case IMAGE_FLOOD_UNDETERMINED:
      return downHatch(fl.undeterminedSpacing, fl.grayInk, 1.2, fl.undeterminedInkOpacity, 1, 0.55, ratio);
    case IMAGE_SKETCH_PILL:
      return pill(sk.pillFill, sk.pillEdge, ratio);
    case IMAGE_SKETCH_CORNER:
      return sketchCorner(ratio);
    case IMAGE_SKETCH_MARK:
      return sketchMark(ratio, false);
    case IMAGE_SKETCH_AIM:
      return sketchMark(ratio, true);
    default: {
      const m = /^waypoint-(.+?)(-dark)?$/.exec(id);
      const type = m ? WAYPOINT_TYPES.find((t) => t === m[1]) : undefined;
      return type ? waypointGlyph(type, !!m![2], ratio) : null;
    }
  }
}
