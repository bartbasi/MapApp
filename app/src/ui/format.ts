// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-11-12" as "November 12, 2026". Anything else is shown as given. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso || 'not stated';
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${month} ${Number(m[3])}, ${m[1]}` : iso;
}

export function formatAcres(acres: number | null): string {
  if (acres === null) return 'not stated';
  return `${Math.round(acres).toLocaleString('en-US')} acres`;
}

const METERS_PER_FOOT = 0.3048;
const METERS_PER_MILE = 1609.344;
const SQ_METERS_PER_ACRE = 4046.8564224;
const SQ_METERS_PER_SQ_FOOT = 0.09290304;
/** Keeps a number on the same line as its unit. */
const NBSP = ' ';

export interface FormattedDistance {
  /** Feet, or miles when long, such as "330 ft" or "1.2 mi". */
  imperial: string;
  /** Meters, or kilometers when long, such as "101 m". */
  metric: string;
  /** Both together, such as "330 ft (101 m)". */
  text: string;
}

export interface DistanceFormat {
  /**
   * exact (the default): whole feet, for a distance measured on the map.
   * about: whole feet under 100 ft, then to the nearest 10 ft, and never
   * under 1 ft or 1 m, for a figure that is itself rough, such as a GPS accuracy.
   */
  rounding?: 'exact' | 'about';
  /** Feet below this many, then miles to one decimal. Default 1,000. */
  milesFrom?: number;
}

/**
 * The app's one way of writing a distance: US units first, meters in
 * brackets. A number and its unit are joined by a no-break space, so they
 * never part at a line end.
 */
export function formatDistance(meters: number, format: DistanceFormat = {}): FormattedDistance {
  if (!Number.isFinite(meters) || meters < 0) return { imperial: 'unknown', metric: 'unknown', text: 'unknown' };
  const milesFrom = format.milesFrom ?? 1000;
  const unit = (n: string, u: string) => `${n}${NBSP}${u}`;
  const both = (imperial: string, metric: string): FormattedDistance => ({ imperial, metric, text: `${imperial} (${metric})` });
  const miles = unit((meters / METERS_PER_MILE).toFixed(1), 'mi');
  const km = unit((meters / 1000).toFixed(1), 'km');
  if (format.rounding === 'about') {
    const ft = meters / METERS_PER_FOOT;
    if (ft >= milesFrom) return both(miles, km);
    const roundFt = ft < 100 ? Math.max(1, Math.round(ft)) : Math.round(ft / 10) * 10;
    return both(unit(roundFt.toLocaleString('en-US'), 'ft'), unit(String(Math.max(1, Math.round(meters))), 'm'));
  }
  const feet = Math.round(meters / METERS_PER_FOOT);
  const imperial = feet < milesFrom ? unit(feet.toLocaleString('en-US'), 'ft') : miles;
  const m = Math.round(meters);
  return both(imperial, m < 1000 ? unit(String(m), 'm') : km);
}

/** Acres for an area, with square feet beside them under one acre. */
export interface FormattedArea {
  /** Such as "0.19 acres", "12.4 acres" or "640 acres". */
  acres: string;
  /** Such as "8,410 sq ft", under one acre only; otherwise empty. */
  sqft: string;
  /** Such as "0.19 acres (8,410 sq ft)" or "12.4 acres". */
  text: string;
}

/**
 * An area in acres: two decimals under 10 acres, one under 1,000, then
 * whole. Under one acre the square feet follow, to the nearest 10 sq ft
 * (nearest 100 from 10,000 sq ft): an area worked out from map lines is
 * never better than that.
 */
export function formatArea(m2: number): FormattedArea {
  if (!Number.isFinite(m2) || m2 < 0) return { acres: 'unknown', sqft: '', text: 'unknown' };
  const acres = m2 / SQ_METERS_PER_ACRE;
  const sqftRaw = m2 / SQ_METERS_PER_SQ_FOOT;
  let acreText: string;
  if (acres < 0.01) acreText = `under 0.01${NBSP}acre`;
  else if (acres < 10) acreText = `${acres.toFixed(2)}${NBSP}${acres.toFixed(2) === '1.00' ? 'acre' : 'acres'}`;
  else if (acres < 1000) acreText = `${acres.toFixed(1)}${NBSP}acres`;
  else acreText = `${Math.round(acres).toLocaleString('en-US')}${NBSP}acres`;
  if (acres >= 1) return { acres: acreText, sqft: '', text: acreText };
  const step = sqftRaw < 10_000 ? 10 : 100;
  const sqft = `${(Math.round(sqftRaw / step) * step).toLocaleString('en-US')}${NBSP}sq${NBSP}ft`;
  return { acres: acreText, sqft, text: `${acreText} (${sqft})` };
}

/**
 * Splits text into plain pieces and parcel IDs (a run of digits and hyphens
 * or dots, at least five long), so a screen can keep each ID on one line: a
 * browser otherwise breaks an ID such as 08-06-23-100-005 at a hyphen.
 */
export function splitIds(text: string): { text: string; id: boolean }[] {
  const out: { text: string; id: boolean }[] = [];
  const re = /\d[\d.-]{3,}\d/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), id: false });
    out.push({ text: m[0], id: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), id: false });
  return out;
}

/**
 * The app's one unit for sizes: 1 MB is 1,000,000 bytes and 1 GB is
 * 1,000,000,000 bytes, as Android's own storage settings count them, so a
 * size here matches what the phone says is free. Every screen, and the
 * download notification, uses these numbers.
 */
export const MB = 1_000_000;
export const GB = 1_000_000_000;

/**
 * A size in MB or GB. Under 100 MB with one decimal, so a 1.7 MB area does
 * not read as 2 MB. Never in bytes or KB.
 */
export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  // Under 0.05 MB would round to 0.0 MB.
  if (bytes < 0.05 * MB) return 'less than 0.1 MB';
  if (bytes < 100 * MB) return `${(bytes / MB).toFixed(1)} MB`;
  if (bytes < 1000 * MB) return `${Math.round(bytes / MB)} MB`;
  return `${(bytes / GB).toFixed(bytes < 10 * GB ? 2 : 1)} GB`;
}

/** The same as formatSize: one unit everywhere. */
export const formatBytes = formatSize;
