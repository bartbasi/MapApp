// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The flood zone layer's data: its classes and the fields of one zone.
// Field names and class meanings follow the archive contract in
// pipeline/README.md ("Fields of the flood layer"), which takes them from
// FEMA's FIRM Database Technical Reference. The words a user reads are in
// ../flood/flood-text.ts.

export const FLOOD_LAYER = 'flood';

/** The app's classes, strongest first. The map colours and patterns by these. */
export const FLOOD_CLASSES = ['floodway', 'high', 'moderate', 'minimal', 'undetermined', 'open_water', 'not_mapped'] as const;
export type FloodClass = (typeof FLOOD_CLASSES)[number];

/** The classes the map shades. Minimal, open water and land FEMA's map leaves out are not shaded. */
export const SHADED_FLOOD_CLASSES = ['floodway', 'high', 'moderate', 'undetermined'] as const satisfies readonly FloodClass[];

/** The classes inside FEMA's special flood hazard area (the 1 percent annual chance flood). */
export const HIGH_RISK_CLASSES: readonly FloodClass[] = ['floodway', 'high'];

/** Classes where FEMA's map says what the risk is. Zone D and land left out of the map do not. */
export const DETERMINED_CLASSES: readonly FloodClass[] = ['floodway', 'high', 'moderate', 'minimal', 'open_water'];

export function isFloodClass(v: unknown): v is FloodClass {
  return typeof v === 'string' && (FLOOD_CLASSES as readonly string[]).includes(v);
}

/** One flood zone as a tile holds it. Absent fields are null. */
export interface FloodZone {
  cls: FloodClass;
  /** FEMA's zone code as published, such as "AE" or "X". */
  zone: string;
  /** FEMA's zone subtype as published, or empty. */
  subtype: string;
  /** Base flood elevation for the whole zone, where FEMA gives one. */
  bfe: number | null;
  /** Flood depth of a zone AO area, where FEMA gives one. */
  depth: number | null;
  /** The unit of bfe and depth as FEMA writes it, such as "Feet". */
  unit: string;
  /** The vertical datum of bfe, such as "NAVD88". */
  datum: string;
  /** The FIRM panel number, such as "17115C0230F". */
  panel: string;
  /** The panel's effective date, YYYY-MM-DD. */
  effDate: string;
  /** An effective Letter of Map Revision that changed this ground, or empty. */
  lomr: string;
  lomrDate: string;
}

function text(props: Record<string, unknown>, k: string): string {
  const v = props[k];
  return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
}

function num(props: Record<string, unknown>, k: string): number | null {
  const v = props[k];
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

/**
 * Reads one zone's properties. A feature with an unknown class is read as
 * zone D ("undetermined"): the app never guesses a lower risk than it can
 * show.
 */
export function readFloodZone(props: Record<string, unknown>): FloodZone {
  const cls = props['class'];
  return {
    cls: isFloodClass(cls) ? cls : 'undetermined',
    zone: text(props, 'zone'),
    subtype: text(props, 'subtype'),
    bfe: num(props, 'bfe'),
    depth: num(props, 'depth'),
    unit: text(props, 'unit'),
    datum: text(props, 'datum'),
    panel: text(props, 'panel'),
    effDate: text(props, 'eff_date'),
    lomr: text(props, 'lomr'),
    lomrDate: text(props, 'lomr_date'),
  };
}

/** Strength for picking one zone where several touch a point: lower is stronger. */
export function floodClassRank(c: FloodClass): number {
  return FLOOD_CLASSES.indexOf(c);
}

/** What the installed archives hold, for the legend. */
export interface FloodContents {
  classes: FloodClass[];
  /** FEMA zone codes present, such as ["A", "AE", "X"]. */
  zones: string[];
  /** FEMA zone subtypes present. */
  subtypes: string[];
  /** False when an archive did not say what it holds, so every class is listed. */
  exact: boolean;
}

/**
 * The values of the class, zone and subtype fields an archive holds, read
 * from tippecanoe's tilestats in the archive's internal metadata. Null if the
 * archive does not say.
 */
export function floodContentsFromTilestats(metadata: unknown): Omit<FloodContents, 'exact'> | null {
  const layers = (metadata as { tilestats?: { layers?: unknown } } | null)?.tilestats?.layers;
  if (!Array.isArray(layers)) return null;
  const layer = layers.find((l) => (l as { layer?: unknown }).layer === FLOOD_LAYER) as
    | { attributes?: Array<{ attribute?: unknown; values?: unknown }> }
    | undefined;
  const values = (name: string): unknown[] | null => {
    const a = layer?.attributes?.find((x) => x.attribute === name);
    return a && Array.isArray(a.values) ? (a.values as unknown[]) : null;
  };
  const classes = values('class');
  if (!classes) return null;
  const strings = (v: unknown[] | null) => (v ?? []).filter((x): x is string => typeof x === 'string');
  return {
    classes: FLOOD_CLASSES.filter((c) => classes.includes(c)),
    zones: strings(values('zone')),
    subtypes: strings(values('subtype')),
  };
}

/** Joins what several archives hold. With none known, every class is listed. */
export function mergeFloodContents(list: ReadonlyArray<Omit<FloodContents, 'exact'> | null>): FloodContents {
  if (list.length === 0 || list.some((x) => x === null)) {
    return { classes: [...FLOOD_CLASSES], zones: [], subtypes: [], exact: false };
  }
  const known = list as Omit<FloodContents, 'exact'>[];
  const classes = new Set(known.flatMap((x) => x.classes));
  return {
    classes: FLOOD_CLASSES.filter((c) => classes.has(c)),
    zones: [...new Set(known.flatMap((x) => x.zones))].sort(),
    subtypes: [...new Set(known.flatMap((x) => x.subtypes))].sort(),
    exact: true,
  };
}
