// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Every color and line pattern the map style uses, in one place. The legend
// and the details panel read the public land entries from here too, so the
// map and its key cannot drift apart.
//
// Designed for a glance outdoors: open ground is pale, woods are a clear
// mid green, water is a saturated blue, roads go from white lanes to amber
// interstates, and the strong saturated hues are kept for public land.
// Contrast and color blindness results are in the comments next to each group.

/** The vector base map (the map view). */
export const basePalette = {
  // Ground. Open ground and fields are nearly the same pale tone, so woods stand out.
  land: '#f5f2e7',
  farmland: '#f2eedb',
  /** Woods against open ground is the first thing to read: lightness 80 against 95 (CIELAB). */
  wood: '#abcd94',
  woodEdge: '#74a35c',
  grass: '#e6ecd0',
  park: '#dde8c9',
  wetland: '#d2e5dc',
  wetlandEdge: '#8fbcae',
  residential: '#ebe6dc',
  built: '#e2dbd1',
  institution: '#e9e1d2',
  special: '#e4e0e6',
  sand: '#efe3bd',
  building: '#d2c9bc',
  // Water: fill, lines (river, creek, ditch) and its names.
  water: '#9ec7e6',
  waterLine: '#3f88c5',
  waterText: '#1c5a8c',
  // The county line is the hunting unit: a wide soft band with a dark dash-dot core.
  boundaryCounty: '#2f2b3a',
  boundaryCountyBand: '#9c8fb0',
  boundaryState: '#2f2b3a',
  boundaryLocal: '#9a9184',
  // Roads, from largest to smallest. Fills and their casings.
  motorway: '#f4b740',
  motorwayCasing: '#8a5a10',
  primaryRoad: '#fbe08c',
  primaryRoadCasing: '#94783a',
  majorRoad: '#ffffff',
  majorRoadCasing: '#5a534a',
  minorRoad: '#ffffff',
  minorRoadCasing: '#736b5f',
  /** Field lanes and tracks: dark brown dashes, easy to tell from paved roads. */
  track: '#6b4a2c',
  path: '#6f6658',
  rail: '#4a4642',
  runway: '#d0cac0',
  // Labels.
  labelText: '#26231f',
  labelHalo: '#ffffff',
  placeText: '#15130f',
  roadText: '#3a362f',
  parkText: '#3d5e2c',
  shieldText: '#ffffff',
  shieldCountyText: '#26231f',
} as const;

/**
 * A plain, muted base map drawn under the imagery, seen only where or when
 * there is no imagery (beyond a county's imagery, or zoomed out past it). It
 * is darker and grayer than the map view so it sits quietly beside imagery.
 */
export const plainPalette = {
  land: '#cfcdc0',
  wood: '#93ad83',
  water: '#7fa8c8',
  waterLine: '#5b8db5',
  road: '#f3f0e6',
  majorRoad: '#fff2c8',
} as const;

/**
 * Lines and names drawn over imagery in the hybrid view. Every line has a
 * dark casing and every name a dark halo, so they read over dark woods and
 * pale fields alike.
 */
export const imageryPalette = {
  background: '#3b3d3a',
  casing: '#141414',
  motorway: '#ffcc4d',
  majorRoad: '#fff1bf',
  minorRoad: '#ffffff',
  track: '#ffd9a8',
  waterLine: '#8fd0ff',
  boundaryCounty: '#ffffff',
  boundaryCountyBand: '#f0e6ff',
  labelText: '#ffffff',
  labelHalo: '#141414',
  waterText: '#c8ecff',
} as const;

/**
 * Public land, one color per managing category (see the archive contract in
 * pipeline/README.md). Kept clear of the base map's woods green, water blue
 * and road amber.
 *
 * Checked with scripts in the design notes (CIEDE2000 between the outline
 * colors, Machado 2009 simulation at full severity):
 * - normal vision: smallest difference 18.8 (county district and university)
 * - protanopia: 6.3 (land trust and other), next 11.5 (state and federal)
 * - deuteranopia: 4.7 (land trust and other), next 8.4 (state and federal)
 * - tritanopia: 7.3 (county district and local)
 * The pairs that come close are told apart by their outline dash
 * (publicLandDash), so color is never the only signal.
 * Outline contrast on the map's open ground: 3.7 (county district) to 9.4 (state).
 * Over imagery every outline sits on a white casing.
 */
export const publicLandPalette = {
  state: '#4b2a8a',
  county_district: '#cc5a0a',
  local: '#c2185b',
  university: '#7a4a1e',
  federal: '#1f5f99',
  ngo: '#0b8276',
  other: '#6b6b6b',
} as const;

/** A darker shade of each category color for site names: 7.0 to 13.0 contrast on white. */
export const publicLandTextPalette = {
  state: '#3b1f70',
  county_district: '#8f3c00',
  local: '#8e0f42',
  university: '#5c3612',
  federal: '#164672',
  ngo: '#075f56',
  other: '#4a4a4a',
} as const;

/**
 * Outline dash per category, in line widths. An empty list is a solid line.
 * Federal (long dashes), land trust (short dashes) and other (dots) differ in
 * pattern from the solid state, district, local and university outlines.
 */
export const publicLandDash: Record<keyof typeof publicLandPalette, readonly number[]> = {
  state: [],
  county_district: [],
  local: [],
  university: [],
  federal: [4, 2],
  ngo: [2, 1.5],
  other: [0.6, 1.6],
};

/**
 * How public land is drawn. The edge is a thin line in the category color;
 * inside it runs a wider translucent band of the same color, so the edge
 * reads over busy ground and over imagery. Closed and restricted land carry
 * a diagonal hatch over the fill.
 */
export const publicLandStyle = {
  /** Light enough that water and woods keep their own color inside public land. */
  fillOpacity: 0.12,
  fillOpacityOnImagery: 0.1,
  bandOpacity: 0.38,
  bandOpacityOnImagery: 0.55,
  outlineWidth: 2,
  outlineWidthOnImagery: 2.2,
  /** The white line under each outline over imagery. */
  casingOnImagery: '#ffffff',
  /** Closed land: dense hatch. Restricted land: sparse hatch. Line spacing in screen pixels. */
  hatchDark: '#1e1b18',
  hatchDarkOpacity: 0.55,
  hatchLight: '#ffffff',
  hatchLightOpacity: 0.55,
  hatchClosedSpacing: 8,
  hatchRestrictedSpacing: 14,
} as const;

/**
 * FEMA flood zones (the `flood` layer, pipeline/README.md). One hue family,
 * a clear sky blue that reads as water, kept off the base map's pale lake
 * blue (#9ec7e6) and the position marker's royal blue (#1559d6). The classes
 * differ first by pattern, so colour is never the only signal:
 * - floodway: the strongest fill under a dense hatch running down to the
 *   right, unlike public land's hatch, which runs up to the right;
 * - high risk: a clear fill with short staggered ripple strokes;
 * - moderate risk: a faint fill with sparse dots;
 * - not determined (FEMA zone D): a grey fill with a sparse grey hatch;
 * - minimal risk, open water and land left off FEMA's map: no fill at all.
 * Each pattern mark is a dark ink stroke with a white stroke beside it, as
 * in the public land hatch, so it shows on the pale map and on dark woods.
 * Zone edges are not stroked: FEMA's zones are cut at every map panel line,
 * and a stroke would draw those cuts as if they were zone lines.
 *
 * Checked with docs/evidence/step4/flood/colour_check.py (CIEDE2000
 * between the fills composited on the ground, Machado 2009 simulation at
 * full severity). The fills alone are faint on purpose and come close:
 * on the map's open ground the smallest difference is 4.2 (moderate
 * against unshaded, protanopia); over dark woods 2.6 (floodway against high,
 * tritanopia); floodway against the lake's water fill 2.6. So the fill only
 * says "flood zone here" and the pattern says which class: hatch, ripples,
 * dots and the grey hatch differ in shape for every kind of colour vision.
 */
export const floodPalette = {
  /** Fills as rgba, so one layer draws every class. */
  fill: {
    floodway: 'rgba(10, 112, 200, 0.34)',
    high: 'rgba(22, 140, 222, 0.24)',
    moderate: 'rgba(70, 160, 225, 0.10)',
    undetermined: 'rgba(96, 96, 96, 0.16)',
  },
  /** Over imagery: lighter and a little stronger, so the wash shows on dark woods without hiding them. */
  fillOnImagery: {
    floodway: 'rgba(60, 165, 255, 0.3)',
    high: 'rgba(95, 185, 255, 0.28)',
    moderate: 'rgba(170, 215, 255, 0.16)',
    undetermined: 'rgba(215, 215, 215, 0.22)',
  },
  /** The dark ink of the pattern marks, and the white beside each mark. */
  ink: '#07335c',
  grayInk: '#3a3a3a',
  light: '#ffffff',
  /** Floodway hatch: line gap and widths in screen pixels, opacities 0 to 1. */
  floodwaySpacing: 8,
  floodwayInkWidth: 1.3,
  floodwayInkOpacity: 0.6,
  floodwayLightWidth: 1.1,
  floodwayLightOpacity: 0.5,
  /** High risk ripples: one stroke per 16 by 10 pixel cell, staggered row by row. */
  rippleCellW: 16,
  rippleCellH: 10,
  rippleLength: 7,
  rippleInkWidth: 1.4,
  rippleInkOpacity: 0.66,
  rippleLightOpacity: 0.6,
  /** Moderate risk dots: two per 10 pixel cell. */
  dotCell: 10,
  dotRadius: 1.15,
  dotInkOpacity: 0.6,
  dotLightOpacity: 0.65,
  /** Not determined: a sparse grey hatch. */
  undeterminedSpacing: 12,
  undeterminedInkOpacity: 0.55,
} as const;

/**
 * "Selected": the tapped public land site now, and the tapped parcel later.
 * A yellow core on a black casing, unlike anything else on the map, and
 * readable on the pale map and on imagery.
 */
export const selectionPalette = {
  core: '#ffd400',
  casing: '#111111',
  coreWidth: 3,
  casingWidth: 6.5,
} as const;

/**
 * Property lines (parcel outlines), the app's core layer (D26).
 *
 * A cased line: a chartreuse core on a near-black casing, the same in all
 * three base views. Chartreuse is a hue nothing else on the map uses: roads
 * are white, cream and amber, water is blue, woods are a pale soft green,
 * public land runs purple, orange, crimson, brown, blue and teal, and the
 * position marker is blue. The dark casing carries the line over pale fields
 * and the pale map; the bright core carries it over dark woods. Under
 * red-green colour blindness the core reads as a pale yellow; it is then
 * told from the hybrid view's cream roads by its width (a road is three to
 * six times wider) and by its dark casing on both sides at every zoom.
 *
 * Widths are in screen pixels: quiet at zoom 13 to 14, clear from 15, and
 * heavy from 17 to 20, where a few meters fill the screen.
 * The tapped parcel uses selectionPalette, as a tapped public land site does.
 */
export const parcelPalette = {
  core: '#c8f53a',
  casing: '#161a08',
  /** [zoom, core width] stops. */
  coreWidth: [
    [13, 0.6],
    [14, 0.8],
    [15, 1.4],
    [17, 2.2],
    [20, 3.4],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Casing width beyond the core, on each side together, at zoom 13 and from zoom 15. */
  casingExtraLow: 1.2,
  casingExtraHigh: 2.4,
  /** Quiet at the lowest zooms. */
  opacityLow: 0.55,
  opacityHigh: 1,
} as const;

/**
 * The phone against the property lines (D26), drawn above the parcel
 * outlines and below the marker:
 * - here: the parcel the phone is in, a wide soft glow in the marker's blue
 *   under its lines (unlike the tapped parcel's yellow and black), drawn
 *   below the lines so it never tints them;
 * - connector: dashes in the marker's blue on a white casing, from the
 *   marker to the nearest line, with a short tick across the line;
 * - near: in the caution state, the stretch of line the phone may be on, in
 *   amber and black hazard stripes, matching the readout's caution colours.
 */
export const relationPalette = {
  hereGlow: '#1559d6',
  hereGlowOpacity: 0.35,
  hereGlowOnImagery: '#8fc1ff',
  hereGlowOpacityOnImagery: 0.6,
  hereGlowWidth: 11,
  connector: '#1559d6',
  connectorCasing: '#ffffff',
  connectorWidth: 2.4,
  connectorCasingWidth: 5,
  /** Dash and gap, in line widths. */
  connectorDash: [2, 1.6],
  tick: '#1559d6',
  tickRim: '#ffffff',
  nearStripe: '#ffb000',
  nearDark: '#111111',
  nearWidth: 6,
  nearCasingWidth: 10,
  /** Black stripes over the amber, in line widths. */
  nearDash: [1, 1],
} as const;

/**
 * A tapped parcel's side lengths and corners, and the measuring tool.
 * - Side lengths: dark text in a white pill with a near-black edge, the same
 *   in all three base views; the pill keeps the number readable over busy
 *   imagery and over the parcel lines it sits on.
 * - Corners: a small white diamond with a near-black edge.
 * - The measuring tool: a black and white banded line, like a surveyor's
 *   tape, which no other layer uses; its leg lengths are white text in a
 *   near-black pill, so they are not taken for the parcel's own lengths.
 *   Its points are white circles with a black edge; a point that snapped to
 *   a property corner or line is filled with the selection yellow.
 */
export const dimensionPalette = {
  pillFill: '#ffffff',
  pillEdge: '#14130f',
  pillText: '#14130f',
  cornerFill: '#ffffff',
  cornerEdge: '#14130f',
  labelSize: 13,
  measureDark: '#111111',
  measureLight: '#ffffff',
  measureWidth: 4,
  measureCasingWidth: 8,
  /** The tape's bands, in line widths. */
  measureDash: [2, 2],
  measurePreviewDash: [1, 1.5],
  measureFill: '#ffffff',
  measureFillOpacity: 0.18,
  measurePillFill: '#14130f',
  measurePillEdge: '#ffffff',
  measurePillText: '#ffffff',
  pointRadius: 7,
  pointEdge: 3,
  snapped: '#ffd400',
} as const;

/**
 * A picked address (search/address-mark.ts, D39): "about here on this
 * block", never "this lot". A translucent orchid stroke along the block, like
 * a highlighter over the street, so the street shows through it, and a soft
 * glow at the estimated spot with no hard edge and no centre dot, so it is
 * not read as a point, a pin, the position marker or a lot corner. A street
 * with no number is a faint orchid area with a thin edge where the street
 * runs, and the glow at its middle. The label beside the glow says "About"
 * (or "whole street"), so colour is never the only signal.
 *
 * Orchid is a hue nothing else on the map uses. Checked with the flood
 * check's method (CIEDE2000, Machado 2009 at full severity), the stroke
 * composited on the map's open ground: smallest difference 22.1 to the
 * county line's band (normal vision), 14.9 to the position marker's blue
 * (protanopia), 10.9 to the lake's fill (deuteranopia), 14.7 to the caution
 * amber (tritanopia); against the ground itself 29.6 or more, and 35 or more
 * against dark woods in the imagery.
 */
export const addressPalette = {
  stroke: '#b02ad0',
  strokeOpacity: 0.6,
  strokeOpacityOnImagery: 0.75,
  /** [zoom, width] stops for the block's stroke, in screen pixels. */
  strokeWidth: [
    [12, 8],
    [15, 11],
    [17, 16],
    [20, 28],
  ] as ReadonlyArray<readonly [number, number]>,
  /** A whole street drawn as a line (one running north-south or east-west), seen zoomed out: wider and stronger than a block. */
  streetExtraWidth: 3,
  streetOpacity: 0.85,
  streetOpacityOnImagery: 0.9,
  areaFillOpacity: 0.12,
  areaFillOpacityOnImagery: 0.18,
  areaEdgeWidth: 2,
  glowRadius: 24,
  glowOpacity: 0.55,
  glowOpacityOnImagery: 0.7,
  glowBlur: 0.75,
  text: '#4d0a5c',
  halo: '#ffffff',
  textOnImagery: '#ffffff',
  haloOnImagery: '#2a0633',
  textSize: 15,
} as const;

/**
 * A sketch drawn from a deed or plat (D41), which must never be taken for
 * the county's property lines (a single chartreuse line on a dark edge),
 * the measuring tool (a black and white tape) or a picked address (an orchid
 * highlighter). It is a double line: two cyan rails, each on a near-black
 * edge, with the ground showing between them, so where a sketch lies on a
 * county line the county line shows down its middle. Cyan is a hue no other
 * line uses. Its side lengths sit in cyan pills, its corners are small cyan
 * squares, a corner the user marked carries a white and black ring, and its
 * name is written "Sketch: <name>" in the middle, so the words say what it is
 * as well as the colour and the pattern.
 *
 * Checked with docs/evidence/step4/sketch/colour_check.py (CIEDE2000,
 * Machado 2009 at full severity): against the property line's core 47.1
 * (normal), 48.1 (protanopia), 52.0 (deuteranopia), 20.9 (tritanopia); the
 * nearest line colours are the water lines, 19.0 or more under every kind of
 * vision. The one near match is the lake's fill (1.9 under protanopia), an
 * area, from which the dark edges and the double line set it apart. Against
 * the map's open ground 22 or more, and against dark woods in the imagery 52
 * or more.
 */
export const sketchPalette = {
  rail: '#19d3f0',
  edge: '#062a33',
  /** [zoom, width of each rail] stops, in screen pixels. */
  railWidth: [
    [13, 1.1],
    [15, 1.6],
    [17, 2.2],
    [20, 3],
  ] as ReadonlyArray<readonly [number, number]>,
  /** [zoom, gap between the rails] stops. */
  gapWidth: [
    [13, 1.5],
    [15, 3],
    [17, 4.5],
    [20, 6],
  ] as ReadonlyArray<readonly [number, number]>,
  /** The dark edge beyond each side of a rail. */
  edgeWidth: 1,
  /** The gap of a description that does not close: cyan dashes on the dark edge, in line widths. */
  gapLineWidth: 2.4,
  gapLineDash: [2, 1.6],
  /** The tie from where a description commences: dark dots on a white edge. */
  tieWidth: 2,
  tieDash: [0.4, 2.2],
  tieCasing: '#ffffff',
  pillFill: '#19d3f0',
  pillEdge: '#062a33',
  pillText: '#062a33',
  labelSize: 13,
  titleSize: 15,
  titleText: '#062a33',
  titleHalo: '#ffffff',
  titleTextOnImagery: '#ffffff',
  titleHaloOnImagery: '#062a33',
  /** A sketch drawn only as a preview, before its corner is marked. */
  previewOpacity: 0.55,
  /** The ring round a point the user marked. */
  markRing: '#ffffff',
  /** Where a point being marked would snap to, as for the measuring tool. */
  snapped: '#ffd400',
} as const;

/**
 * The phone's position marker, drawn above everything (DECISIONS D26).
 * A strong blue no other layer uses, inside a white ring with a dark edge,
 * so it reads on the pale map and on dark woods in the imagery. The
 * accuracy circle is a light wash with a firm edge. A stale fix turns gray.
 */
export const positionPalette = {
  dot: '#1559d6',
  ring: '#ffffff',
  /** The soft dark edge outside the white ring, for pale ground. */
  edge: '#0a1630',
  edgeOpacity: 0.45,
  stale: '#80858c',
  accuracyFill: '#1559d6',
  accuracyFillOpacity: 0.13,
  accuracyEdge: '#1559d6',
  accuracyFillOnImagery: '#cfe0ff',
  accuracyFillOpacityOnImagery: 0.2,
  accuracyEdgeOnImagery: '#ffffff',
  accuracyEdgeOpacity: 0.85,
  staleAccuracy: '#80858c',
  /** The heading wedge: the dot's blue, fading outward, with a pale rim. */
  wedge: '#1559d6',
  wedgeRim: '#ffffff',
  /** Sizes in screen pixels. */
  dotRadius: 7.5,
  ringWidth: 3,
  edgeWidth: 1.6,
  accuracyEdgeWidth: 1.5,
  /** The clear square round the dot that no label is placed in (images.ts keepout). */
  keepoutSize: 44,
} as const;

/** Route number shields: a dark shield for interstate, US and state routes, a light one for county roads. */
export const shieldPalette = {
  major: '#2e3b4e',
  majorBorder: '#ffffff',
  county: '#ffffff',
  countyBorder: '#3a362f',
} as const;

/**
 * Waypoints: a round pin in the color the user picked, with the type's small
 * picture in it, a white edge and a dark edge outside that. The white edge
 * reads on dark woods in the imagery, the dark edge on the pale map, so every
 * one of the eight colors shows on both. The blue is darker and more violet
 * than the position marker's blue, and a pin always carries a picture, so
 * the two are not taken for each other.
 */
export const waypointPalette = {
  colors: {
    red: '#d42a20',
    orange: '#e06a0a',
    yellow: '#f4cc1c',
    green: '#2b9443',
    blue: '#2343a8',
    purple: '#8a3cc6',
    pink: '#e0439a',
    white: '#ffffff',
  },
  /** The pin colors light enough that the picture is drawn dark on them. */
  darkGlyphOn: ['yellow', 'white'] as readonly string[],
  glyphLight: '#ffffff',
  glyphDark: '#1d1a14',
  /** Sizes in screen pixels: the colored disc, its white edge, the dark edge outside that. */
  pinRadius: 11,
  /**
   * A pin the position marker stands on is drawn this much larger, so its
   * color shows as a band round the marker (under-marker.ts). The marker's
   * dot, white ring and soft edge reach about 12 pixels out.
   */
  pinRadiusUnderMarker: 17,
  whiteEdge: 2.5,
  white: '#ffffff',
  darkEdge: 1.5,
  dark: '#14130f',
  /** The picture's image, in screen pixels square; its grid of 24 is drawn at this size. */
  glyphSize: 17,
  /** The ring round the waypoint whose panel is open, or the one being placed. */
  ringGap: 5,
  ringWhite: 2.5,
  ringDark: 1.5,
  /** The name under the pin. */
  labelSize: 13,
  labelMinzoom: 12,
  labelText: '#14130f',
  labelHalo: '#ffffff',
  labelTextOnImagery: '#ffffff',
  labelHaloOnImagery: '#14130f',
  /** A pin being placed, before it is saved. */
  previewOpacity: 0.8,
} as const;

/**
 * Tracks (D46): a line in the track's color, from the waypoint colors, over
 * a dark casing, so every color reads on the pale map and on the imagery.
 * The track being recorded is drawn dashed, with the casing showing between
 * the dashes, so it is never taken for a finished one. The track whose panel
 * is open gets a white glow under its casing.
 */
export const trackPalette = {
  casing: '#14130f',
  casingOpacity: 0.85,
  glow: '#ffffff',
  glowOpacity: 0.9,
  /** Line widths in screen pixels at zoom 12 and zoom 18. */
  lineWidth: [
    [12, 2.5],
    [18, 4.5],
  ] as const,
  /** The casing is this much wider than the line, on each side together. */
  casingExtra: 3,
  glowExtra: 8,
  /** The dashes of the track being recorded, in line widths. */
  liveDash: [2, 1.2] as const,
  /** A run of a single point. */
  dotRadius: 4,
  dotStroke: 2,
} as const;
