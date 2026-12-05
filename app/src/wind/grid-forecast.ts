// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The wind in the National Weather Service's forecast grid for a point, as
// one entry an hour (D13). The grid gives each quantity as a list of values,
// each valid for a stretch of time:
//
//   "windDirection": { "uom": "wmoUnit:degree_(angle)",
//     "values": [ { "validTime": "2026-12-05T18:00:00+00:00/PT3H", "value": 330 }, ... ] }
//
// Here each stretch is spread over the whole hours it covers, and the three
// quantities (speed, direction, gust) are joined hour by hour.
//
// Nothing is guessed. A quantity in a unit this code does not know is left
// out. An hour with no speed and no direction is left out. A value that is
// not a believable number is left out.

export interface WindHour {
  /** The start of the hour, in milliseconds since 1970 (UTC). */
  timeMs: number;
  /** Where the wind blows from, degrees clockwise from north; null when the forecast has none for the hour. */
  dirDeg: number | null;
  /** Kilometers an hour; null when the forecast has none for the hour. */
  speedKmh: number | null;
  gustKmh: number | null;
}

const HOUR_MS = 3_600_000;
/** The forecast runs about a week; no single value is valid for longer than this. */
const MAX_SPAN_HOURS = 24 * 8;
export const MAX_HOURS = 24 * 8;

/** A length of time as the grid writes it ("PT3H", "P1DT6H", "PT30M"), in milliseconds; null when it does not read. */
export function parseDuration(text: string): number | null {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(text);
  if (!m || text === 'P' || text.endsWith('T')) return null;
  const [, d, h, min, s] = m;
  const ms = (Number(d ?? 0) * 24 + Number(h ?? 0)) * HOUR_MS + Number(min ?? 0) * 60_000 + Number(s ?? 0) * 1000;
  return ms > 0 ? ms : null;
}

/** A stretch of time as the grid writes it, "start/duration"; null when it does not read. */
export function parseValidTime(text: unknown): { startMs: number; endMs: number } | null {
  if (typeof text !== 'string') return null;
  const slash = text.indexOf('/');
  if (slash < 0) return null;
  const start = text.slice(0, slash);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(start)) return null;
  const startMs = Date.parse(start);
  const span = parseDuration(text.slice(slash + 1));
  if (Number.isNaN(startMs) || span === null) return null;
  return { startMs, endMs: startMs + span };
}

/** What to multiply a speed by to get kilometers an hour, by the unit the grid names; undefined for a unit not known here. */
const SPEED_TO_KMH: Record<string, number> = {
  'wmoUnit:km_h-1': 1,
  'wmoUnit:m_s-1': 3.6,
  'wmoUnit:kt': 1.852,
  'wmoUnit:[kn_i]': 1.852,
  'wmoUnit:mi_h-1': 1.609344,
  'wmoUnit:[mi_i].h-1': 1.609344,
};

const DEGREE_UNITS = ['wmoUnit:degree_(angle)', 'wmoUnit:deg'];

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** One quantity spread over whole hours: hour start -> value. */
function hourly(layer: unknown, convert: (v: number) => number | null): Map<number, number> {
  const out = new Map<number, number>();
  if (!isObj(layer) || !Array.isArray(layer['values'])) return out;
  for (const item of layer['values']) {
    if (!isObj(item)) continue;
    const span = parseValidTime(item['validTime']);
    const raw = item['value'];
    if (!span || typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    const value = convert(raw);
    if (value === null) continue;
    const first = Math.ceil(span.startMs / HOUR_MS);
    const end = Math.min(Math.ceil(span.endMs / HOUR_MS), first + MAX_SPAN_HOURS);
    // A stretch shorter than an hour that covers no hour start still gives its own hour a value.
    if (end <= first) {
      const h = Math.floor(span.startMs / HOUR_MS) * HOUR_MS;
      if (!out.has(h)) out.set(h, value);
      continue;
    }
    for (let h = first; h < end; h++) out.set(h * HOUR_MS, value);
  }
  return out;
}

function speedLayer(layer: unknown): Map<number, number> {
  const factor = isObj(layer) && typeof layer['uom'] === 'string' ? SPEED_TO_KMH[layer['uom']] : undefined;
  if (factor === undefined) return new Map();
  return hourly(layer, (v) => (v >= 0 && v < 500 ? v * factor : null));
}

export type GridRead = { ok: true; hours: WindHour[]; updatedAt: string | null } | { ok: false; error: string };

/**
 * Reads the wind out of a forecast grid answer (GET /gridpoints/{office}/{x},{y}).
 * Gives the hours from `fromMs` on (the hour that holds it included), in
 * order, at most MAX_HOURS of them.
 */
export function readGridWind(body: unknown, fromMs: number): GridRead {
  const props = isObj(body) ? body['properties'] : undefined;
  if (!isObj(props)) return { ok: false, error: 'the answer has no "properties"' };
  const dirLayer = props['windDirection'];
  const dirUnitOk = isObj(dirLayer) && typeof dirLayer['uom'] === 'string' && DEGREE_UNITS.includes(dirLayer['uom']);
  const dirs = dirUnitOk ? hourly(dirLayer, (v) => (v >= 0 && v <= 360 ? (v === 360 ? 0 : v) : null)) : new Map<number, number>();
  const speeds = speedLayer(props['windSpeed']);
  const gusts = speedLayer(props['windGust']);
  if (dirs.size === 0 && speeds.size === 0) return { ok: false, error: 'the answer has no wind this code can read' };

  const firstHour = Math.floor(fromMs / HOUR_MS) * HOUR_MS;
  const times = [...new Set([...dirs.keys(), ...speeds.keys()])].filter((t) => t >= firstHour).sort((a, b) => a - b);
  const hours: WindHour[] = times.slice(0, MAX_HOURS).map((timeMs) => ({
    timeMs,
    dirDeg: dirs.get(timeMs) ?? null,
    speedKmh: speeds.get(timeMs) ?? null,
    gustKmh: gusts.get(timeMs) ?? null,
  }));
  const updated = typeof props['updateTime'] === 'string' && !Number.isNaN(Date.parse(props['updateTime'])) ? new Date(Date.parse(props['updateTime'])).toISOString() : null;
  return { ok: true, hours, updatedAt: updated };
}
