// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Reading a file the user picked, and deciding what an import would do,
// before anything is stored. The screen shows the counts and the user
// confirms.
//
// THE RULE FOR A WAYPOINT ALREADY ON THE PHONE
//
// - A waypoint this app exported carries its id. If the phone has a waypoint
//   with that id:
//     - the same in every field: nothing to do ("already here");
//     - the file's copy was changed later than the phone's: the phone's is
//       updated from the file, and keeps its photo;
//     - otherwise the phone's copy is kept ("newer on this phone").
// - A waypoint from another program has no id of ours. It counts as already
//   here when the phone has a waypoint at the very same position with the
//   same name and notes, so reading one file twice does not double every
//   pin. Anything else is added.
// - The same waypoint twice in one file is taken once.
//
// Nothing is ever deleted by an import.

import type { Waypoint } from '../waypoints/waypoint';
import { readGeoJson } from './geojson';
import { readGpx } from './gpx';
import type { FileRead, ReadContext, ReadWaypoint } from './items';

/** Reads a GPX or GeoJSON file by what its text starts with, whatever its name. */
export function readInterchangeFile(text: string, ctx: ReadContext): FileRead {
  const start = text.slice(0, 2000).replace(/^﻿/, '').trimStart();
  if (start.startsWith('<')) return readGpx(text, ctx);
  if (start.startsWith('{')) return readGeoJson(text, ctx);
  return { ok: false, error: 'neither a GPX file nor a GeoJSON file' };
}

export interface WaypointImportPlan {
  /** New to the phone. */
  add: Waypoint[];
  /** On the phone already, and newer in the file: the phone's copy becomes this (its photo kept). */
  update: Waypoint[];
  /** On the phone already and the same. */
  same: number;
  /** On the phone already, and the phone's copy is as new or newer. */
  newerHere: number;
}

/** Two waypoints the same in everything but the photo, which no file carries. */
export function sameButPhoto(x: Waypoint, y: Waypoint): boolean {
  return (
    x.id === y.id &&
    x.name === y.name &&
    x.type === y.type &&
    x.customType === y.customType &&
    x.notes === y.notes &&
    x.color === y.color &&
    x.at.lng === y.at.lng &&
    x.at.lat === y.at.lat &&
    x.at.accuracyM === y.at.accuracyM &&
    x.at.elevationM === y.at.elevationM &&
    x.at.source === y.at.source &&
    x.at.time === y.at.time &&
    x.goodWinds.length === y.goodWinds.length &&
    x.goodWinds.every((s, i) => s === y.goodWinds[i]) &&
    x.createdAt === y.createdAt &&
    x.updatedAt === y.updatedAt
  );
}

const spotKey = (w: Waypoint) => `${w.at.lng},${w.at.lat}|${w.name}|${w.notes}`;

export function planWaypointImport(existing: readonly Waypoint[], read: readonly ReadWaypoint[]): WaypointImportPlan {
  const plan: WaypointImportPlan = { add: [], update: [], same: 0, newerHere: 0 };
  const byId = new Map(existing.map((w) => [w.id, w]));
  const spots = new Set(existing.map(spotKey));
  const seenIds = new Set<string>();

  for (const r of read) {
    const w = r.waypoint;
    if (r.own) {
      if (seenIds.has(w.id)) continue;
      seenIds.add(w.id);
      const here = byId.get(w.id);
      if (!here) {
        plan.add.push(w);
        spots.add(spotKey(w));
      } else if (sameButPhoto(here, w)) plan.same++;
      else if (Date.parse(w.updatedAt) > Date.parse(here.updatedAt)) plan.update.push({ ...w, photo: here.photo });
      else plan.newerHere++;
      continue;
    }
    const key = spotKey(w);
    if (spots.has(key)) {
      plan.same++;
      continue;
    }
    spots.add(key);
    plan.add.push(w);
  }
  return plan;
}
