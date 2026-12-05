// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Waypoints and tracks as a GPX 1.1 file, and back.
//
// WRITING. Each waypoint is a <wpt> with the standard fields any program
// reads: position, elevation, time, name, notes (<desc>) and what it is
// (<type>). Beside them, in <extensions>, is this app's own record
// (<mapapp:waypoint>, in the namespace MAPAPP_NS) with what GPX has no
// field for: the id, the type, the color, the accuracy, the times and the
// good wind directions. A
// track is a <trk> with one <trkseg> for each unbroken run.
//
// READING. A <wpt> with a readable record of this app's is taken from that
// record, so an export read back is the same waypoint. Any other <wpt> is
// read from its standard fields. Tracks (<trk>) and routes (<rte>, read as
// a track of one run) are read the same way. A point with no usable
// position is left out and counted.
//
// A photo does not travel: GPX has no place for one.

import { validateWaypoint, WAYPOINT_FORMAT, WAYPOINT_VERSION, type Waypoint } from '../waypoints/waypoint';
import { displayName, typeFromText, typeText } from '../waypoints/waypoint-text';
import {
  readElevation,
  readNumber,
  readTime,
  readTrackOwn,
  TextTidier,
  trackText,
  validLngLat,
  waypointFromForeign,
  writeNumber,
  type FileRead,
  type InterchangeTrack,
  type ReadContext,
  type ReadWaypoint,
  type TrackPoint,
} from './items';
import { child, childrenNamed, escapeXml, parseXml, type XmlElement } from './xml';

export const GPX_NS = 'http://www.topografix.com/GPX/1/1';
/** The namespace of this app's own records inside a GPX file. */
export const MAPAPP_NS = 'urn:mapapp:gpx:1';
export const GPX_MIME = 'application/gpx+xml';

const e = (s: string) => escapeXml(s);
const a = (s: string) => escapeXml(s, true);

function writeWaypoint(w: Waypoint): string {
  const lines: string[] = [];
  lines.push(`  <wpt lat="${writeNumber(w.at.lat)}" lon="${writeNumber(w.at.lng)}">`);
  if (w.at.elevationM !== null) lines.push(`    <ele>${writeNumber(w.at.elevationM)}</ele>`);
  lines.push(`    <time>${e(w.at.time ?? w.createdAt)}</time>`);
  lines.push(`    <name>${e(displayName(w))}</name>`);
  if (w.notes) lines.push(`    <desc>${e(w.notes)}</desc>`);
  const kind = typeText(w);
  if (kind) lines.push(`    <type>${e(kind)}</type>`);
  const own: Array<[string, string]> = [
    ['id', w.id],
    ['type', w.type],
    ['color', w.color],
    ['source', w.at.source],
    ['created', w.createdAt],
    ['updated', w.updatedAt],
  ];
  if (w.customType) own.push(['customType', w.customType]);
  if (w.at.accuracyM !== null) own.push(['accuracy', writeNumber(w.at.accuracyM)]);
  if (w.at.time !== null) own.push(['positionTime', w.at.time]);
  // The <name> above is what other programs show; a waypoint the user left unnamed says so here.
  if (w.name === '') own.push(['unnamed', 'true']);
  if (w.goodWinds.length > 0) own.push(['goodWinds', w.goodWinds.join(',')]);
  lines.push('    <extensions>');
  lines.push(`      <mapapp:waypoint ${own.map(([k, v]) => `${k}="${a(v)}"`).join(' ')}/>`);
  lines.push('    </extensions>');
  lines.push('  </wpt>');
  return lines.join('\n');
}

function writeTrack(t: InterchangeTrack): string {
  const lines: string[] = ['  <trk>'];
  if (t.name) lines.push(`    <name>${e(t.name)}</name>`);
  if (t.notes) lines.push(`    <desc>${e(t.notes)}</desc>`);
  if (t.id !== null) {
    const own: Array<[string, string]> = [['id', t.id]];
    if (t.own) {
      own.push(['color', t.own.color]);
      // The <name> above is what other programs show; a track the user left unnamed says so here.
      if (t.own.name === '') own.push(['unnamed', 'true']);
      own.push(['runs', t.own.runs.map(([s, e]) => `${s}-${e}`).join(',')]);
      own.push(['origin', t.own.origin]);
      own.push(['created', t.own.createdAt]);
    }
    lines.push('    <extensions>');
    lines.push(`      <mapapp:track ${own.map(([k, v]) => `${k}="${a(v)}"`).join(' ')}/>`);
    lines.push('    </extensions>');
  }
  for (const seg of t.segments) {
    lines.push('    <trkseg>');
    for (const p of seg) {
      const inner = (p.elevationM !== null ? `<ele>${writeNumber(p.elevationM)}</ele>` : '') + (p.time !== null ? `<time>${e(p.time)}</time>` : '');
      const head = `<trkpt lat="${writeNumber(p.lat)}" lon="${writeNumber(p.lng)}"`;
      lines.push(inner ? `      ${head}>${inner}</trkpt>` : `      ${head}/>`);
    }
    lines.push('    </trkseg>');
  }
  lines.push('  </trk>');
  return lines.join('\n');
}

/** A GPX 1.1 document holding the waypoints and tracks given. `now` is written as the file's time. */
export function writeGpx(waypoints: readonly Waypoint[], tracks: readonly InterchangeTrack[], now: Date): string {
  const parts = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<gpx version="1.1" creator="MapApp" xmlns="${GPX_NS}" xmlns:mapapp="${MAPAPP_NS}">`,
    '  <metadata>',
    `    <time>${now.toISOString()}</time>`,
    '  </metadata>',
    ...waypoints.map(writeWaypoint),
    ...tracks.map(writeTrack),
    '</gpx>',
  ];
  return parts.join('\n') + '\n';
}

function textOf(el: XmlElement, name: string): string | null {
  const c = child(el, name);
  return c ? c.text : null;
}

/** This app's own record inside an element's <extensions>, if it has one. */
function ownRecord(el: XmlElement, name: string): XmlElement | undefined {
  return child(el, 'extensions')?.children.find((c) => c.ns === MAPAPP_NS && c.name === name);
}

/** The waypoint a <wpt> with this app's record stands for; null when the record does not read. */
function ownWaypoint(el: XmlElement, rec: XmlElement, lng: number, lat: number): Waypoint | null {
  const at = rec.attrs;
  const unnamed = at.get('unnamed') === 'true';
  const accuracy = at.has('accuracy') ? readNumber(at.get('accuracy')) : null;
  if (at.has('accuracy') && accuracy === null) return null;
  const w = {
    format: WAYPOINT_FORMAT,
    version: WAYPOINT_VERSION,
    id: at.get('id'),
    name: unnamed ? '' : (textOf(el, 'name') ?? ''),
    type: at.get('type'),
    customType: at.get('customType') ?? '',
    notes: textOf(el, 'desc') ?? '',
    color: at.get('color'),
    at: {
      lng,
      lat,
      accuracyM: accuracy,
      elevationM: readNumber(textOf(el, 'ele')),
      source: at.get('source'),
      time: at.get('positionTime') ?? null,
    },
    photo: null,
    // Checked with the rest below: anything but sectors in order makes the record unreadable.
    goodWinds: at.has('goodWinds') ? (at.get('goodWinds') as string).split(',').map((s) => (/^\d{1,2}$/.test(s) ? Number(s) : -1)) : [],
    createdAt: at.get('created'),
    updatedAt: at.get('updated'),
  };
  return validateWaypoint(w).length === 0 ? (w as Waypoint) : null;
}

/**
 * What another program's waypoint is: its <type> in the file's own word.
 * Its <sym> names a picture on a hand GPS ("Flag, Blue"), which is not what
 * the place is, so it counts only when it is the name of one of this app's
 * types.
 */
function foreignType(type: string | null, sym: string | null): string | null {
  if (type !== null && type.trim() !== '') return type;
  return sym !== null && typeFromText(sym) !== null ? sym : null;
}

function readPoint(el: XmlElement): TrackPoint | null {
  const lat = readNumber(el.attrs.get('lat'));
  const lng = readNumber(el.attrs.get('lon'));
  if (!validLngLat(lng, lat)) return null;
  return { lng: lng as number, lat: lat as number, elevationM: readElevation(readNumber(textOf(el, 'ele'))), time: readTime(textOf(el, 'time')) };
}

/** Reads a GPX file's text. */
export function readGpx(text: string, ctx: ReadContext): FileRead {
  const parsed = parseXml(text);
  if (!parsed.ok) return { ok: false, error: `not readable as XML: ${parsed.error}` };
  const root = parsed.root;
  if (root.name !== 'gpx') return { ok: false, error: `not a GPX file: the document is <${root.name}>` };

  const tidier = new TextTidier();
  const waypoints: ReadWaypoint[] = [];
  const tracks: InterchangeTrack[] = [];
  const skipped: string[] = [];

  childrenNamed(root, 'wpt').forEach((el, i) => {
    const lat = readNumber(el.attrs.get('lat'));
    const lng = readNumber(el.attrs.get('lon'));
    if (!validLngLat(lng, lat)) {
      skipped.push(`waypoint ${i + 1}: no usable position`);
      return;
    }
    const rec = ownRecord(el, 'waypoint');
    const own = rec ? ownWaypoint(el, rec, lng as number, lat as number) : null;
    if (own) {
      waypoints.push({ waypoint: own, own: true });
      return;
    }
    const desc = textOf(el, 'desc');
    const cmt = textOf(el, 'cmt');
    const waypoint = waypointFromForeign(
      {
        lng: lng as number,
        lat: lat as number,
        elevationM: readElevation(readNumber(textOf(el, 'ele'))),
        time: readTime(textOf(el, 'time')),
        name: textOf(el, 'name'),
        notes: desc && cmt && desc.trim() !== cmt.trim() ? `${desc.trim()}\n${cmt.trim()}` : (desc ?? cmt),
        typeText: foreignType(textOf(el, 'type'), textOf(el, 'sym')),
      },
      ctx,
      tidier,
    );
    waypoints.push({ waypoint, own: false });
  });

  const readRuns = (el: XmlElement, runs: XmlElement[][], what: string, n: number) => {
    const segments: TrackPoint[][] = [];
    let lost = 0;
    for (const run of runs) {
      const seg: TrackPoint[] = [];
      for (const p of run) {
        const pt = readPoint(p);
        if (pt) seg.push(pt);
        else lost++;
      }
      if (seg.length > 0) segments.push(seg);
    }
    if (lost > 0) skipped.push(`${what} ${n}: ${lost} point${lost === 1 ? '' : 's'} with no usable position`);
    if (segments.length === 0) {
      skipped.push(`${what} ${n}: no points`);
      return;
    }
    const rec = ownRecord(el, 'track');
    const id = rec?.attrs.get('id') ?? null;
    const name = trackText(tidier, textOf(el, 'name'), false);
    const track: InterchangeTrack = {
      id: id !== null && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id) ? id : null,
      name,
      notes: trackText(tidier, textOf(el, 'desc') ?? textOf(el, 'cmt'), true),
      segments,
    };
    // The rest of this app's record counts only when no point was lost, so its run times still match the segments.
    if (rec && track.id !== null && rec.attrs.has('color') && lost === 0) {
      const runsText = rec.attrs.get('runs') ?? '';
      const runTimes: unknown[] = runsText === '' ? [] : runsText.split(',').map((r) => (/^\d{1,15}-\d{1,15}$/.test(r) ? r.split('-').map(Number) : null));
      const own = readTrackOwn(rec.attrs.get('unnamed') === 'true' ? '' : name, rec.attrs.get('color'), runTimes, segments.length, rec.attrs.get('origin'), rec.attrs.get('created'));
      if (own) track.own = own;
    }
    tracks.push(track);
  };
  childrenNamed(root, 'trk').forEach((el, i) =>
    readRuns(
      el,
      childrenNamed(el, 'trkseg').map((s) => childrenNamed(s, 'trkpt')),
      'track',
      i + 1,
    ),
  );
  childrenNamed(root, 'rte').forEach((el, i) => readRuns(el, [childrenNamed(el, 'rtept')], 'route', i + 1));

  return { ok: true, contents: { waypoints, tracks, skipped, cutTexts: tidier.cut } };
}
