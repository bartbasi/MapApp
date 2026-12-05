// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { newWaypoint, validateWaypoint, WAYPOINT_COLORS, WAYPOINT_TYPES, type Waypoint, type WaypointPosition } from '../waypoints/waypoint';
import { readGeoJson, writeGeoJson } from './geojson';
import { GPX_NS, MAPAPP_NS, readGpx, writeGpx } from './gpx';
import { planWaypointImport, readInterchangeFile } from './import-plan';
import { readNumber, readTime, writeNumber, type FileContents, type FileRead, type InterchangeTrack, type ReadContext } from './items';
import { escapeXml, parseXml } from './xml';

const NOW = new Date('2026-12-05T18:00:00.000Z');

function context(): ReadContext {
  let n = 0;
  return { newId: () => `new-${++n}`, now: NOW };
}

const AT: WaypointPosition = { lng: -88.2434012, lat: 40.1164987, accuracyM: 1.25, elevationM: null, source: 'gps', time: '2026-12-01T15:00:00.000Z' };

/** One waypoint of every type and color, with every awkward thing a field may hold. */
function everyKind(): Waypoint[] {
  const out: Waypoint[] = [];
  WAYPOINT_TYPES.forEach((type, i) => {
    const w = newWaypoint(`wp-${i}_${type}`, { ...AT, lng: AT.lng + i * 0.001, lat: AT.lat - i * 0.0005 }, type, new Date(`2026-12-0${i + 1}T10:00:00.000Z`));
    w.color = WAYPOINT_COLORS[i % WAYPOINT_COLORS.length] as Waypoint['color'];
    w.updatedAt = `2026-12-0${i + 2}T11:30:00.000Z`;
    out.push(w);
  });
  const [corner, camera, stand, parking, sighting, custom] = out as [Waypoint, Waypoint, Waypoint, Waypoint, Waypoint, Waypoint];
  corner.name = 'NE corner <iron pin> & "cap"';
  corner.notes = "Found 2 ft west of the fence.\n\tSet in concrete; it's flush with the ground.\n\nSee plat book 12 > page 4 & ]]> <b>not markup</b>";
  camera.name = '';
  camera.at = { ...camera.at, accuracyM: null, time: null, source: 'map' };
  stand.name = 'Stand: café – 🦌';
  stand.at = { ...stand.at, elevationM: 213.5 };
  stand.goodWinds = [0, 1, 14, 15];
  parking.notes = 'Gate code is not written here.';
  parking.at = { ...parking.at, source: 'import', accuracyM: 0 };
  sighting.name = 'Tree stand';
  custom.customType = 'Gate & culvert';
  custom.name = '';
  // A last one: custom with no word at all, no name, at the edge of the numbers.
  const bare = newWaypoint('bare', { lng: -0.0000001, lat: 1e-7, accuracyM: null, elevationM: -12.25, source: 'map', time: null }, 'custom', NOW);
  out.push(bare);
  for (const w of out) expect(validateWaypoint(w), w.id).toEqual([]);
  return out;
}

function tracks(): InterchangeTrack[] {
  return [
    {
      id: 'trk-1',
      name: 'West fence line <walked>',
      notes: 'Started at the gate.\nPaused at the creek & went on.',
      segments: [
        [
          { lng: -88.25, lat: 40.11, elevationM: 210.2, time: '2026-12-01T15:00:00.000Z' },
          { lng: -88.2501, lat: 40.1101, elevationM: null, time: '2026-12-01T15:00:05.000Z' },
          { lng: -88.2502, lat: 40.1102, elevationM: 211, time: null },
        ],
        [
          { lng: -88.26, lat: 40.12, elevationM: null, time: '2026-12-01T15:20:00.000Z' },
          { lng: -88.2601, lat: 40.1201, elevationM: null, time: '2026-12-01T15:20:05.000Z' },
        ],
      ],
    },
    { id: 'trk-2', name: '', notes: '', segments: [[{ lng: -88.3, lat: 40.2, elevationM: null, time: null }]] },
    // With this app's own record: never named (the file shows the day), orange, and each run's own start and end.
    {
      id: 'trk-3',
      name: 'Track of Dec 1, 2026, 9:00 AM',
      notes: '',
      segments: [
        [{ lng: -88.25, lat: 40.11, elevationM: null, time: '2026-12-01T15:00:05.000Z' }],
        [{ lng: -88.26, lat: 40.12, elevationM: null, time: '2026-12-01T15:20:00.000Z' }],
      ],
      own: {
        name: '',
        color: 'orange',
        runs: [
          [Date.parse('2026-12-01T15:00:00.000Z'), Date.parse('2026-12-01T15:10:00.000Z')],
          [Date.parse('2026-12-01T15:19:58.000Z'), Date.parse('2026-12-01T15:20:30.000Z')],
        ],
        origin: 'recorded',
        createdAt: '2026-12-01T14:59:58.000Z',
      },
    },
    { id: 'trk-4', name: 'Named, no times', notes: '', segments: [[{ lng: -88.3, lat: 40.2, elevationM: null, time: null }]], own: { name: 'Named, no times', color: 'blue', runs: [], origin: 'import', createdAt: '2026-11-30T12:00:00.000Z' } },
  ];
}

function contents(r: FileRead): FileContents {
  if (!r.ok) throw new Error(r.error);
  return r.contents;
}

describe('the XML reader', () => {
  it('reads elements, attributes, text, entities and CDATA', () => {
    const got = parseXml('﻿<?xml version="1.0"?>\r\n<!-- c --><a x="1 &amp; 2" y=\'&#65;&#x42;\'><b>one &lt; two</b><b><![CDATA[<raw> & ]]></b><c/>tail</a>\n');
    if (!got.ok) throw new Error(got.error);
    expect(got.root.name).toBe('a');
    expect(got.root.attrs.get('x')).toBe('1 & 2');
    expect(got.root.attrs.get('y')).toBe('AB');
    expect(got.root.children.map((c) => [c.name, c.text])).toEqual([
      ['b', 'one < two'],
      ['b', '<raw> & '],
      ['c', ''],
    ]);
    expect(got.root.text).toBe('tail');
  });

  it('resolves prefixes to namespaces, whatever the prefix is called', () => {
    const got = parseXml(`<gpx xmlns="${GPX_NS}" xmlns:q="${MAPAPP_NS}"><wpt><q:waypoint id="1"/><inner xmlns="urn:other"><deep/></inner></wpt></gpx>`);
    if (!got.ok) throw new Error(got.error);
    const wpt = got.root.children[0]!;
    expect(got.root.ns).toBe(GPX_NS);
    expect(wpt.ns).toBe(GPX_NS);
    expect([wpt.children[0]!.name, wpt.children[0]!.ns]).toEqual(['waypoint', MAPAPP_NS]);
    expect(wpt.children[1]!.children[0]!.ns).toBe('urn:other');
    expect(got.root.attrs.size).toBe(0);
  });

  it('skips a document type declaration and never expands an entity it defines', () => {
    const got = parseXml('<!DOCTYPE gpx [ <!ENTITY big "aaaaaaaaaa"> <!ENTITY x SYSTEM "file:///etc/passwd"> ]><gpx><name>&big;&x;</name></gpx>');
    if (!got.ok) throw new Error(got.error);
    expect(got.root.children[0]!.text).toBe('&big;&x;');
  });

  it('refuses what is not well formed, saying where', () => {
    for (const bad of ['', 'plain text', '<a>', '<a></b>', '<a x=1/>', '<a x="1" x="2"/>', '<a/><b/>', '<a><!-- open</a>', '<1a/>', '</a>']) {
      const got = parseXml(bad);
      expect(got.ok, bad).toBe(false);
      if (!got.ok) expect(got.error).toMatch(/\(at character \d+\)$/);
    }
  });

  it('refuses nesting deeper than its limit', () => {
    expect(parseXml('<a>'.repeat(60) + '</a>'.repeat(60)).ok).toBe(true);
    expect(parseXml('<a>'.repeat(70) + '</a>'.repeat(70)).ok).toBe(false);
  });

  it('escapes what it writes so it reads back the same', () => {
    const text = 'a < b & c > d "q" \'s\' ]]> \n\tend';
    const got = parseXml(`<a v="${escapeXml(text, true)}">${escapeXml(text)}</a>`);
    if (!got.ok) throw new Error(got.error);
    expect(got.root.text).toBe(text);
    expect(got.root.attrs.get('v')).toBe(text);
    expect(escapeXml('bad\u0001￿char')).toBe('bad��char');
  });
});

describe('numbers and times in files', () => {
  it('writes a number plainly and exactly', () => {
    for (const v of [0, -88.2434012, 40.1164987, 1e-7, -0.0000001, 123456789.123, 5e-324]) {
      const s = writeNumber(v);
      expect(s).not.toMatch(/e/i);
      expect(Number(s)).toBe(v === 5e-324 ? Number(s) : v);
    }
    expect(writeNumber(1e-7)).toBe('0.0000001');
  });

  it('reads only plain numbers', () => {
    expect(readNumber(' 40.5 ')).toBe(40.5);
    expect(readNumber('-88')).toBe(-88);
    expect(readNumber('1e-7')).toBe(1e-7);
    for (const bad of ['', 'abc', '40,5', '0x10', 'NaN', 'Infinity', '1 2', null, undefined]) expect(readNumber(bad), String(bad)).toBeNull();
  });

  it('reads a time into the form the app keeps', () => {
    expect(readTime('2026-12-01T09:00:00-06:00')).toBe('2026-12-01T15:00:00.000Z');
    expect(readTime(' 2026-12-01T15:00:00Z ')).toBe('2026-12-01T15:00:00.000Z');
    for (const bad of ['', 'yesterday', '2026-12-01', '2026-13-45T99:00:00Z', null]) expect(readTime(bad), String(bad)).toBeNull();
  });
});

describe('GPX', () => {
  it('an export read back gives every waypoint and track as it was', () => {
    const ws = everyKind();
    const ts = tracks();
    const got = contents(readGpx(writeGpx(ws, ts, NOW), context()));
    expect(got.skipped).toEqual([]);
    expect(got.cutTexts).toBe(0);
    expect(got.waypoints.every((r) => r.own)).toBe(true);
    expect(got.waypoints.map((r) => r.waypoint)).toEqual(ws);
    expect(got.tracks).toEqual(ts);
  });

  it('leaves the photo behind', () => {
    const w = { ...everyKind()[0]!, photo: { id: 'ph-1', width: 800, height: 600 } };
    const got = contents(readGpx(writeGpx([w], [], NOW), context()));
    expect(got.waypoints[0]!.waypoint).toEqual({ ...w, photo: null });
  });

  it('is a GPX 1.1 document other programs can read: standard fields, in the standard order', () => {
    const ws = everyKind();
    const xml = writeGpx(ws, tracks(), NOW);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="MapApp" xmlns="http://www.topografix.com/GPX/1/1"')).toBe(true);
    const parsed = parseXml(xml);
    if (!parsed.ok) throw new Error(parsed.error);
    const order = ['ele', 'time', 'name', 'desc', 'type', 'extensions'];
    const wpts = parsed.root.children.filter((c) => c.name === 'wpt');
    expect(wpts).toHaveLength(ws.length);
    for (const el of wpts) {
      expect(el.ns).toBe(GPX_NS);
      const names = el.children.map((c) => c.name);
      expect(names).toEqual(order.filter((n) => names.includes(n)));
      expect(Number(el.attrs.get('lat'))).not.toBeNaN();
    }
    // An unnamed waypoint still shows as something in another program.
    expect(wpts[1]!.children.find((c) => c.name === 'name')!.text).toBe('Trail camera');
    expect(wpts[5]!.children.find((c) => c.name === 'name')!.text).toBe('Gate & culvert');
    expect(wpts[6]!.children.find((c) => c.name === 'name')!.text).toBe('Waypoint');
    const trk = parsed.root.children.find((c) => c.name === 'trk')!;
    expect(trk.children.filter((c) => c.name === 'trkseg').map((s) => s.children.length)).toEqual([3, 2]);
  });

  it("reads another program's file from its standard fields", () => {
    const xml = `<?xml version="1.0"?>
<gpx version="1.1" creator="Some GPS" xmlns="${GPX_NS}">
  <wpt lat="40.10" lon="-88.20"><ele>215.4</ele><time>2025-11-01T12:00:00Z</time><name> Gate </name><cmt>north gate</cmt><desc>Locked in winter</desc><sym>Flag, Blue</sym></wpt>
  <wpt lat="40.11" lon="-88.21"><name>Stand 4</name><type>tree stand</type></wpt>
  <wpt lat="40.12" lon="-88.22"/>
  <wpt lat="north" lon="-88.2"><name>broken</name></wpt>
  <wpt lat="95" lon="-88.2"><name>off the earth</name></wpt>
  <rte><name>Way in</name><rtept lat="40.1" lon="-88.2"/><rtept lat="40.2" lon="-88.3"/></rte>
  <trk><name>Walk</name><trkseg><trkpt lat="40.1" lon="-88.2"><ele>200</ele><time>2025-11-01T12:00:00Z</time></trkpt><trkpt lat="bad" lon="1"/></trkseg><trkseg/></trk>
  <trk><name>Empty</name></trk>
</gpx>`;
    const got = contents(readGpx(xml, context()));
    expect(got.waypoints.map((r) => r.own)).toEqual([false, false, false]);
    const [gate, stand, bare] = got.waypoints.map((r) => r.waypoint) as [Waypoint, Waypoint, Waypoint];
    expect(gate).toMatchObject({
      id: 'new-1',
      name: 'Gate',
      notes: 'Locked in winter\nnorth gate',
      type: 'custom',
      customType: '',
      at: { lng: -88.2, lat: 40.1, elevationM: 215.4, accuracyM: null, source: 'import', time: '2025-11-01T12:00:00.000Z' },
      createdAt: '2025-11-01T12:00:00.000Z',
      updatedAt: NOW.toISOString(),
      photo: null,
    });
    expect(stand).toMatchObject({ name: 'Stand 4', type: 'tree-stand', customType: '', goodWinds: [] });
    expect(bare).toMatchObject({ name: '', type: 'custom', customType: '', notes: '' });
    for (const r of got.waypoints) expect(validateWaypoint(r.waypoint)).toEqual([]);
    expect(got.tracks.map((t) => [t.id, t.name, t.segments.map((s) => s.length)])).toEqual([
      [null, 'Walk', [1]],
      [null, 'Way in', [2]],
    ]);
    expect(got.tracks[0]!.segments[0]![0]).toEqual({ lng: -88.2, lat: 40.1, elevationM: 200, time: '2025-11-01T12:00:00.000Z' });
    expect(got.skipped).toEqual(['waypoint 4: no usable position', 'waypoint 5: no usable position', 'track 1: 1 point with no usable position', 'track 2: no points']);
  });

  it("takes a hand GPS's symbol as the type only when it names one of this app's types", () => {
    const xml = '<gpx><wpt lat="40" lon="-88"><sym>Flag, Blue</sym></wpt><wpt lat="40.1" lon="-88"><sym>Parking</sym></wpt><wpt lat="40.2" lon="-88"><type>Culvert</type><sym>Parking</sym></wpt></gpx>';
    const got = contents(readGpx(xml, context())).waypoints.map((r) => [r.waypoint.type, r.waypoint.customType]);
    expect(got).toEqual([
      ['custom', ''],
      ['parking', ''],
      ['custom', 'Culvert'],
    ]);
  });

  it('carries the good wind directions of a stand, and refuses a record whose directions do not read', () => {
    const stand = everyKind()[2]!;
    const xml = writeGpx([stand], [], NOW);
    expect(xml).toContain('goodWinds="0,1,14,15"');
    for (const bad of ['goodWinds="15,0"', 'goodWinds="0,0,1"', 'goodWinds="0,16"', 'goodWinds="north"', 'goodWinds=""']) {
      const got = contents(readGpx(xml.replace('goodWinds="0,1,14,15"', bad), context())).waypoints[0]!;
      expect(got.own, bad).toBe(false);
      expect(got.waypoint.goodWinds).toEqual([]);
    }
  });

  it("drops a track's own record when it does not read, and keeps the track", () => {
    const xml = writeGpx([], tracks(), NOW);
    expect(xml).toContain('<mapapp:track id="trk-3" color="orange" unnamed="true" runs="1796137200000-1796137800000,1796138398000-1796138430000" origin="recorded" created="2026-12-01T14:59:58.000Z"/>');
    for (const [from, to] of [
      ['color="orange"', 'color="teal"'],
      ['runs="1796137200000-1796137800000,1796138398000-1796138430000"', 'runs="1796137200000-1796137800000"'],
      ['runs="1796137200000-1796137800000,', 'runs="1796137800000-1796137200000,'],
      ['runs="1796137200000-', 'runs="soon-'],
      ['origin="recorded"', 'origin="found"'],
      ['created="2026-12-01T14:59:58.000Z"', 'created="last week"'],
    ] as const) {
      const got = contents(readGpx(xml.replace(from, to), context())).tracks[2]!;
      expect(got.id, to).toBe('trk-3');
      expect(got.own, to).toBeUndefined();
      expect(got.segments).toHaveLength(2);
    }
  });

  it('reads a GPX 1.0 file and one with no namespace', () => {
    for (const head of ['<gpx version="1.0" xmlns="http://www.topografix.com/GPX/1/0">', '<gpx>']) {
      const got = contents(readGpx(`${head}<wpt lat="40.1" lon="-88.2"><name>A</name></wpt></gpx>`, context()));
      expect(got.waypoints.map((r) => r.waypoint.name)).toEqual(['A']);
    }
  });

  it('falls back to the standard fields when this app\'s record does not read', () => {
    const w = everyKind()[2]!;
    const xml = writeGpx([w], [], NOW).replace('color="yellow"', 'color="teal"').replace(/color="[a-z]+"/, 'color="teal"');
    const got = contents(readGpx(xml, context()));
    expect(got.waypoints).toHaveLength(1);
    expect(got.waypoints[0]!.own).toBe(false);
    expect(got.waypoints[0]!.waypoint).toMatchObject({ id: 'new-1', name: w.name, type: 'tree-stand', at: { lng: w.at.lng, lat: w.at.lat, source: 'import' } });
  });

  it('cuts text that is too long, and counts it', () => {
    const xml = `<gpx><wpt lat="40" lon="-88"><name>${'n'.repeat(200)}</name><desc>${'d'.repeat(5000)}</desc><type>${'t'.repeat(100)}</type></wpt></gpx>`;
    const got = contents(readGpx(xml, context()));
    const w = got.waypoints[0]!.waypoint;
    expect([w.name.length, w.notes.length, w.customType.length]).toEqual([80, 4000, 40]);
    expect(got.cutTexts).toBe(3);
    expect(validateWaypoint(w)).toEqual([]);
  });

  it('says why a file is not GPX', () => {
    expect(readGpx('<kml></kml>', context())).toEqual({ ok: false, error: 'not a GPX file: the document is <kml>' });
    const bad = readGpx('<gpx><wpt></gpx>', context());
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toMatch(/^not readable as XML: /);
  });
});

describe('GeoJSON', () => {
  it('an export read back gives every waypoint and track as it was', () => {
    const ws = everyKind();
    const ts = tracks();
    const got = contents(readGeoJson(writeGeoJson(ws, ts), context()));
    expect(got.skipped).toEqual([]);
    expect(got.cutTexts).toBe(0);
    expect(got.waypoints.every((r) => r.own)).toBe(true);
    expect(got.waypoints.map((r) => r.waypoint)).toEqual(ws);
    expect(got.tracks).toEqual(ts);
  });

  it('is plain GeoJSON other programs can read', () => {
    const doc = JSON.parse(writeGeoJson(everyKind(), tracks())) as { type: string; features: Array<{ type: string; geometry: { type: string; coordinates: unknown[] }; properties: Record<string, unknown> }> };
    expect(doc.type).toBe('FeatureCollection');
    expect(doc.features.map((f) => f.geometry.type)).toEqual([...Array(7).fill('Point'), ...Array(4).fill('MultiLineString')]);
    expect(doc.features[1]!.properties['name']).toBe('Trail camera');
    expect(doc.features[2]!.geometry.coordinates).toHaveLength(3);
    expect(doc.features[0]!.geometry.coordinates).toHaveLength(2);
  });

  it("reads another program's shapes: points as waypoints, lines as tracks, the rest left out", () => {
    const doc = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'Point', coordinates: [-88.2, 40.1, 210] }, properties: { title: 'Pin', notes: 'From the map', type: 'Parking', time: '2025-01-01T00:00:00Z' } },
        { type: 'Feature', geometry: { type: 'MultiPoint', coordinates: [[-88.3, 40.2], [200, 40.2]] }, properties: { name: 'Pair' } },
        { type: 'Feature', geometry: { type: 'LineString', coordinates: [[-88.2, 40.1], [-88.3, 40.2], ['x', 1]] }, properties: { name: 'Line' } },
        { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }, properties: {} },
        { type: 'Feature', geometry: null, properties: null },
        'nonsense',
        { type: 'Feature', geometry: { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [-88.4, 40.3] }] }, properties: { name: 'Inside' } },
      ],
    };
    const got = contents(readGeoJson(JSON.stringify(doc), context()));
    expect(got.waypoints.map((r) => [r.own, r.waypoint.name, r.waypoint.type])).toEqual([
      [false, 'Pin', 'parking'],
      [false, 'Pair', 'custom'],
      [false, 'Inside', 'custom'],
    ]);
    expect(got.waypoints[0]!.waypoint).toMatchObject({ notes: 'From the map', at: { elevationM: 210, time: '2025-01-01T00:00:00.000Z' } });
    expect(got.tracks.map((t) => [t.name, t.segments.map((s) => s.length)])).toEqual([['Line', [2]]]);
    expect(got.skipped).toEqual([
      'feature 2, point 2: no usable position',
      'feature 3: 1 point with no usable position',
      'feature 4: a Polygon is neither a waypoint nor a track',
      'feature 5: no geometry',
      'feature 6: not a feature',
    ]);
    for (const r of got.waypoints) expect(validateWaypoint(r.waypoint)).toEqual([]);
  });

  it('reads one feature and a bare geometry', () => {
    expect(contents(readGeoJson('{"type":"Feature","geometry":{"type":"Point","coordinates":[-88,40]},"properties":{"name":"One"}}', context())).waypoints[0]!.waypoint.name).toBe('One');
    expect(contents(readGeoJson('{"type":"Point","coordinates":[-88,40]}', context())).waypoints).toHaveLength(1);
  });

  it('falls back to the usual properties when this app\'s record does not read', () => {
    const w = everyKind()[2]!;
    const doc = JSON.parse(writeGeoJson([w], [])) as { features: Array<{ properties: { mapapp: Record<string, unknown> } }> };
    doc.features[0]!.properties.mapapp['color'] = 'teal';
    const got = contents(readGeoJson(JSON.stringify(doc), context()));
    expect(got.waypoints[0]!.own).toBe(false);
    expect(got.waypoints[0]!.waypoint).toMatchObject({ id: 'new-1', name: w.name, type: 'tree-stand' });
  });

  it('says why a file is not GeoJSON', () => {
    expect(readGeoJson('{', context()).ok).toBe(false);
    expect(readGeoJson('[1,2]', context()).ok).toBe(false);
    expect(readGeoJson('{"type":"FeatureCollection"}', context()).ok).toBe(false);
  });
});

describe('reading a picked file', () => {
  it('goes by what the text starts with', () => {
    const ws = everyKind();
    expect(contents(readInterchangeFile('﻿  \n' + writeGpx(ws, [], NOW), context())).waypoints).toHaveLength(ws.length);
    expect(contents(readInterchangeFile(writeGeoJson(ws, []), context())).waypoints).toHaveLength(ws.length);
    expect(readInterchangeFile('lat,lon\n40,-88', context())).toEqual({ ok: false, error: 'neither a GPX file nor a GeoJSON file' });
  });
});

describe('what an import would do', () => {
  const read = (ws: Waypoint[]) => contents(readGpx(writeGpx(ws, [], NOW), context())).waypoints;

  it('adds everything to an empty phone', () => {
    const ws = everyKind();
    const plan = planWaypointImport([], read(ws));
    expect(plan.add).toEqual(ws);
    expect([plan.update.length, plan.same, plan.newerHere]).toEqual([0, 0, 0]);
  });

  it('does nothing for waypoints that are already here and the same, photo or not', () => {
    const ws = everyKind();
    const here = ws.map((w, i) => (i === 0 ? { ...w, photo: { id: 'ph', width: 10, height: 10 } } : w));
    const plan = planWaypointImport(here, read(ws));
    expect([plan.add.length, plan.update.length, plan.same, plan.newerHere]).toEqual([0, 0, ws.length, 0]);
  });

  it('updates from a newer copy in the file and keeps the photo on the phone', () => {
    const ws = everyKind();
    const photo = { id: 'ph', width: 10, height: 10 };
    const here = { ...ws[0]!, photo };
    const inFile = { ...ws[0]!, name: 'Renamed elsewhere', updatedAt: '2026-12-20T00:00:00.000Z' };
    const plan = planWaypointImport([here], read([inFile]));
    expect(plan.update).toEqual([{ ...inFile, photo }]);
    expect([plan.add.length, plan.same, plan.newerHere]).toEqual([0, 0, 0]);
  });

  it('keeps the phone\'s copy when it is as new or newer', () => {
    const ws = everyKind();
    const here = { ...ws[0]!, name: 'Renamed here', updatedAt: '2026-12-20T00:00:00.000Z' };
    const plan = planWaypointImport([here], read([ws[0]!]));
    expect([plan.add.length, plan.update.length, plan.same, plan.newerHere]).toEqual([0, 0, 0, 1]);
    const sameTime = { ...ws[0]!, name: 'Different, same time' };
    expect(planWaypointImport([sameTime], read([ws[0]!])).newerHere).toBe(1);
  });

  it("does not double another program's pins when its file is read twice, or holds one twice", () => {
    const xml = '<gpx><wpt lat="40.1" lon="-88.2"><name>A</name></wpt><wpt lat="40.1" lon="-88.2"><name>A</name></wpt><wpt lat="40.1" lon="-88.2"><name>B</name></wpt></gpx>';
    const first = planWaypointImport([], contents(readGpx(xml, context())).waypoints);
    expect(first.add.map((w) => w.name)).toEqual(['A', 'B']);
    expect(first.same).toBe(1);
    const second = planWaypointImport(first.add, contents(readGpx(xml, context())).waypoints);
    expect([second.add.length, second.same]).toEqual([0, 3]);
  });

  it('takes a waypoint that is twice in one of this app\'s files once', () => {
    const w = everyKind()[0]!;
    const plan = planWaypointImport([], read([w, w]));
    expect(plan.add).toEqual([w]);
  });
});
