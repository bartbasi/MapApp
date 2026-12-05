// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Waypoints and tracks as a GeoJSON file, and back.
//
// WRITING. A FeatureCollection. Each waypoint is a Point feature with the
// properties any program shows ("name", "description", "type"), and under
// "mapapp" this app's own record of it. A track is a MultiLineString
// feature, one line for each unbroken run, with the points' times under
// "mapapp" (a GeoJSON position has no place for a time).
//
// READING. A Point with a readable record of this app's is taken from that
// record, so an export read back is the same waypoint. Any other Point (and
// each point of a MultiPoint) is read from its usual properties. A
// LineString or MultiLineString is read as a track. Other shapes are left
// out and counted.
//
// A photo does not travel in this format either.

import { validateWaypoint, WAYPOINT_FORMAT, WAYPOINT_VERSION, type Waypoint } from '../waypoints/waypoint';
import { displayName, typeText } from '../waypoints/waypoint-text';
import {
  readElevation,
  readTime,
  readTrackOwn,
  TextTidier,
  trackText,
  validLngLat,
  waypointFromForeign,
  type FileContents,
  type FileRead,
  type InterchangeTrack,
  type ReadContext,
  type TrackPoint,
} from './items';

export const GEOJSON_MIME = 'application/geo+json';

type Json = Record<string, unknown>;

function position(lng: number, lat: number, elevationM: number | null): number[] {
  return elevationM === null ? [lng, lat] : [lng, lat, elevationM];
}

function waypointFeature(w: Waypoint): Json {
  const properties: Json = { name: displayName(w) };
  if (w.notes) properties['description'] = w.notes;
  const kind = typeText(w);
  if (kind) properties['type'] = kind;
  properties['mapapp'] = {
    kind: 'waypoint',
    id: w.id,
    name: w.name,
    type: w.type,
    customType: w.customType,
    color: w.color,
    accuracyM: w.at.accuracyM,
    source: w.at.source,
    time: w.at.time,
    goodWinds: w.goodWinds,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
  return { type: 'Feature', geometry: { type: 'Point', coordinates: position(w.at.lng, w.at.lat, w.at.elevationM) }, properties };
}

function trackFeature(t: InterchangeTrack): Json {
  const properties: Json = {};
  if (t.name) properties['name'] = t.name;
  if (t.notes) properties['description'] = t.notes;
  properties['mapapp'] = { kind: 'track', id: t.id, times: t.segments.map((seg) => seg.map((p) => p.time)), ...(t.own ? { name: t.own.name, color: t.own.color, runs: t.own.runs, origin: t.own.origin, createdAt: t.own.createdAt } : {}) };
  return {
    type: 'Feature',
    geometry: { type: 'MultiLineString', coordinates: t.segments.map((seg) => seg.map((p) => position(p.lng, p.lat, p.elevationM))) },
    properties,
  };
}

/** A GeoJSON FeatureCollection holding the waypoints and tracks given. */
export function writeGeoJson(waypoints: readonly Waypoint[], tracks: readonly InterchangeTrack[]): string {
  return JSON.stringify({ type: 'FeatureCollection', features: [...waypoints.map(waypointFeature), ...tracks.map(trackFeature)] }, null, 1) + '\n';
}

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

/** A position as [lng, lat, elevation or null]; null when it is not one. */
function readPosition(v: unknown): [number, number, number | null] | null {
  if (!Array.isArray(v) || v.length < 2) return null;
  const [lng, lat, ele] = v as unknown[];
  if (typeof lng !== 'number' || typeof lat !== 'number' || !Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (!validLngLat(lng, lat)) return null;
  return [lng, lat, typeof ele === 'number' && Number.isFinite(ele) ? readElevation(ele) : null];
}

/** The waypoint a Point with this app's record stands for; null when the record does not read. */
function ownWaypoint(rec: Json, props: Json, at: [number, number, number | null]): Waypoint | null {
  const w = {
    format: WAYPOINT_FORMAT,
    version: WAYPOINT_VERSION,
    id: rec['id'],
    name: rec['name'],
    type: rec['type'],
    customType: rec['customType'],
    notes: str(props['description']) ?? '',
    color: rec['color'],
    at: { lng: at[0], lat: at[1], accuracyM: rec['accuracyM'] ?? null, elevationM: at[2], source: rec['source'], time: rec['time'] ?? null },
    photo: null,
    goodWinds: rec['goodWinds'] ?? [],
    createdAt: rec['createdAt'],
    updatedAt: rec['updatedAt'],
  };
  return validateWaypoint(w).length === 0 ? (w as Waypoint) : null;
}

/** Reads a GeoJSON file's text: a FeatureCollection, one Feature, or a bare geometry. */
export function readGeoJson(text: string, ctx: ReadContext): FileRead {
  let value: unknown;
  try {
    value = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return { ok: false, error: 'not readable as JSON' };
  }
  if (!isObj(value) || typeof value['type'] !== 'string') return { ok: false, error: 'not a GeoJSON file: no "type"' };

  const tidier = new TextTidier();
  const contents: FileContents = { waypoints: [], tracks: [], skipped: [], cutTexts: 0 };

  const addPoint = (coords: unknown, props: Json, what: string, mayBeOwn: boolean) => {
    const at = readPosition(coords);
    if (!at) {
      contents.skipped.push(`${what}: no usable position`);
      return;
    }
    const rec = props['mapapp'];
    if (mayBeOwn && isObj(rec) && rec['kind'] === 'waypoint') {
      const own = ownWaypoint(rec, props, at);
      if (own) {
        contents.waypoints.push({ waypoint: own, own: true });
        return;
      }
    }
    const waypoint = waypointFromForeign(
      {
        lng: at[0],
        lat: at[1],
        elevationM: at[2],
        time: readTime(str(props['time']) ?? str(props['timestamp'])),
        name: str(props['name']) ?? str(props['title']),
        notes: str(props['description']) ?? str(props['notes']) ?? str(props['desc']),
        typeText: str(props['type']),
      },
      ctx,
      tidier,
    );
    contents.waypoints.push({ waypoint, own: false });
  };

  const addLines = (lines: unknown, props: Json, what: string) => {
    if (!Array.isArray(lines)) {
      contents.skipped.push(`${what}: no coordinates`);
      return;
    }
    const rec = isObj(props['mapapp']) && props['mapapp']['kind'] === 'track' ? props['mapapp'] : null;
    const times = rec && Array.isArray(rec['times']) ? (rec['times'] as unknown[]) : null;
    const segments: TrackPoint[][] = [];
    let lost = 0;
    lines.forEach((line, li) => {
      if (!Array.isArray(line)) return;
      // Times are used only when they match the line point for point.
      const lineTimes = times && Array.isArray(times[li]) && (times[li] as unknown[]).length === line.length ? (times[li] as unknown[]) : null;
      const seg: TrackPoint[] = [];
      line.forEach((c, pi) => {
        const at = readPosition(c);
        if (!at) {
          lost++;
          return;
        }
        seg.push({ lng: at[0], lat: at[1], elevationM: at[2], time: lineTimes ? readTime(str(lineTimes[pi])) : null });
      });
      if (seg.length > 0) segments.push(seg);
    });
    if (lost > 0) contents.skipped.push(`${what}: ${lost} point${lost === 1 ? '' : 's'} with no usable position`);
    if (segments.length === 0) {
      contents.skipped.push(`${what}: no points`);
      return;
    }
    const id = rec ? str(rec['id']) : null;
    const track: InterchangeTrack = {
      id: id !== null && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id) ? id : null,
      name: trackText(tidier, str(props['name']) ?? str(props['title']), false),
      notes: trackText(tidier, str(props['description']) ?? str(props['notes']), true),
      segments,
    };
    // The rest of this app's record counts only when no point was lost, so its run times still match the lines.
    if (rec && track.id !== null && 'color' in rec && lost === 0 && segments.length === lines.length) {
      const own = readTrackOwn(rec['name'], rec['color'], rec['runs'], segments.length, rec['origin'], rec['createdAt']);
      if (own) track.own = own;
    }
    contents.tracks.push(track);
  };

  const addGeometry = (g: unknown, props: Json, what: string, depth: number) => {
    if (!isObj(g) || typeof g['type'] !== 'string') {
      contents.skipped.push(`${what}: no geometry`);
      return;
    }
    switch (g['type']) {
      case 'Point':
        addPoint(g['coordinates'], props, what, true);
        break;
      case 'MultiPoint':
        if (Array.isArray(g['coordinates'])) g['coordinates'].forEach((c, i) => addPoint(c, props, `${what}, point ${i + 1}`, false));
        else contents.skipped.push(`${what}: no coordinates`);
        break;
      case 'LineString':
        addLines([g['coordinates']], props, what);
        break;
      case 'MultiLineString':
        addLines(g['coordinates'], props, what);
        break;
      case 'GeometryCollection':
        if (depth < 4 && Array.isArray(g['geometries'])) g['geometries'].forEach((x, i) => addGeometry(x, props, `${what}, part ${i + 1}`, depth + 1));
        else contents.skipped.push(`${what}: a collection that cannot be read`);
        break;
      default:
        contents.skipped.push(`${what}: a ${g['type']} is neither a waypoint nor a track`);
    }
  };

  const addFeature = (f: unknown, what: string) => {
    if (!isObj(f) || f['type'] !== 'Feature') {
      contents.skipped.push(`${what}: not a feature`);
      return;
    }
    addGeometry(f['geometry'], isObj(f['properties']) ? f['properties'] : {}, what, 0);
  };

  if (value['type'] === 'FeatureCollection') {
    if (!Array.isArray(value['features'])) return { ok: false, error: 'not a GeoJSON file: a FeatureCollection with no "features"' };
    value['features'].forEach((f, i) => addFeature(f, `feature ${i + 1}`));
  } else if (value['type'] === 'Feature') addFeature(value, 'the feature');
  else addGeometry(value, {}, 'the shape', 0);

  contents.cutTexts = tidier.cut;
  return { ok: true, contents };
}
