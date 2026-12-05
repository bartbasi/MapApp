// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { newWaypoint } from '../../waypoints/waypoint';
import {
  EXPORT_CANCELLED_TEXT,
  MAX_IMPORT_BYTES,
  currentFileNote,
  listKey,
  accuracyLine,
  coordinatesText,
  datesText,
  exportDoneText,
  fromPhoneText,
  importButtonText,
  importDoneText,
  importLines,
  rowDistanceText,
  sourceText,
  tooLargeText,
} from './waypoint-words';

const NBSP = ' ';
const plain = (s: string) => s.replaceAll(NBSP, ' ');
const phone = { lng: -88.95, lat: 39.84, accuracyM: 4 };
/** A spot about 100 m north-east of the phone. */
const ne = { lng: -88.95 + 70.7 / (111_320 * Math.cos((39.84 * Math.PI) / 180)), lat: 39.84 + 70.7 / 111_320, accuracyM: null };

describe('waypoint words', () => {
  it('gives the coordinates to six decimals, latitude first', () => {
    expect(coordinatesText({ lng: -88.951234, lat: 39.841236 })).toBe('39.841236, -88.951234');
  });

  it('says where the position came from and how accurate it is', () => {
    expect(sourceText({ source: 'gps' })).toBe('Taken from the phone’s GPS.');
    expect(sourceText({ source: 'map' })).toBe('Marked on the map.');
    expect(sourceText({ source: 'import' })).toBe('Read from a file.');
    expect(plain(accuracyLine(3)!)).toBe('Accurate to about 10 ft (3 m).');
    expect(accuracyLine(null)).toBeNull();
  });

  it('says how far and which way a waypoint is from the phone', () => {
    expect(plain(fromPhoneText(phone, ne))).toBe('328 ft (100 m) to the northeast of you.');
    expect(plain(rowDistanceText(phone, ne))).toBe('328 ft to the northeast');
  });

  it('says the phone is at the waypoint when it is within the GPS error', () => {
    const near = { lng: phone.lng, lat: phone.lat + 3 / 111_320, accuracyM: 5 };
    expect(fromPhoneText(phone, near)).toBe('You are at it, as near as the GPS can tell.');
    expect(rowDistanceText(phone, near)).toBe('Here');
  });

  it('gives the day it was added, and the day it was changed when that is later', () => {
    const w = newWaypoint('a', { ...phone, accuracyM: null, elevationM: null, source: 'map', time: null }, 'corner', new Date(2026, 11, 5, 12));
    expect(datesText(w.createdAt, w.updatedAt)).toBe('Added December 5, 2026.');
    expect(datesText(w.createdAt, new Date(2026, 11, 7, 12).toISOString())).toBe('Added December 5, 2026. Last changed December 7, 2026.');
  });

  it('says what a file would do, one idea per sentence', () => {
    const w = newWaypoint('a', { ...phone, accuracyM: null, elevationM: null, source: 'map', time: null }, 'corner', new Date());
    const lines = importLines({ plan: { add: [w, w], update: [w], same: 3, newerHere: 1 }, skipped: 2, cut: 1, tracks: 4 });
    expect(lines).toEqual([
      '2 waypoints are new to this phone and would be added.',
      '1 waypoint was changed later in the file and would be updated here. Its photo stays.',
      '3 waypoints are already on this phone and would be left as they are.',
      '1 waypoint is newer on this phone than in the file and would be left as it is.',
      '2 items in the file could not be read and would be left out.',
      '1 name or note was too long and would be cut to the length a waypoint holds.',
      'The file also holds 4 tracks. This phone does not keep tracks.',
    ]);
    expect(importLines({ plan: { add: [], update: [], same: 1, newerHere: 0 }, skipped: 0, cut: 0, tracks: 0 })).toEqual(['1 waypoint is already on this phone and would be left as it is.']);
    expect(importButtonText({ add: [w, w], update: [w], same: 0, newerHere: 0 })).toBe('Add 2 and update 1');
    expect(importButtonText({ add: [w], update: [], same: 0, newerHere: 0 })).toBe('Add 1 waypoint');
    expect(importButtonText({ add: [], update: [w, w], same: 0, newerHere: 0 })).toBe('Update 2 waypoints');
    expect(importLines({ plan: { add: [], update: [], same: 0, newerHere: 0 }, skipped: 0, cut: 0, tracks: 1 })).toEqual([
      'The file holds no waypoints this app can read.',
      'The file also holds 1 track. This phone does not keep tracks.',
    ]);
  });

  it('says what an import and an export did', () => {
    expect(importDoneText(2, 1, 0)).toBe('Added 2 waypoints. Updated 1 waypoint.');
    expect(importDoneText(0, 0, 1)).toBe('1 waypoint could not be saved. Read the file again to try once more.');
    expect(importDoneText(0, 0, 0)).toBe('Nothing was changed.');
    expect(importDoneText(3, 0, 0, 2, 1)).toBe('Added 3 waypoints. Added 2 tracks. 1 track could not be saved. Read the file again to try once more.');
    expect(exportDoneText(3, 'mapapp-waypoints-2026-12-05.gpx')).toBe('Saved 3 waypoints to mapapp-waypoints-2026-12-05.gpx. Photos stay on this phone.');
  });

  it('refuses a file over 20 MB in words', () => {
    expect(tooLargeText(MAX_IMPORT_BYTES + 5_000_000)).toBe('This file is 25.0 MB. The app reads files of up to 20.0 MB, so it was not read.');
  });
});

describe('the line about the last file saved', () => {
  const list = [
    { id: 'a', updatedAt: '2026-12-05T10:00:00.000Z' },
    { id: 'b', updatedAt: '2026-12-05T11:00:00.000Z' },
  ];

  it('shows while the list is the one that was saved, and goes once a waypoint is deleted, added or changed', () => {
    const note = { text: exportDoneText(2, 'mapapp-waypoints-2026-12-05.gpx'), saved: true, listKey: listKey(list) };
    expect(currentFileNote(note, listKey(list))).toBe(note);
    expect(currentFileNote(note, listKey(list.slice(1)))).toBeNull();
    expect(currentFileNote(note, listKey([...list, { id: 'c', updatedAt: '2026-12-05T12:00:00.000Z' }]))).toBeNull();
    expect(currentFileNote(note, listKey([list[0]!, { id: 'b', updatedAt: '2026-12-05T12:30:00.000Z' }]))).toBeNull();
    expect(currentFileNote(null, listKey(list))).toBeNull();
  });

  it('says plainly that nothing was saved when the save screen was closed', () => {
    expect(EXPORT_CANCELLED_TEXT).toBe('The save screen was closed, so no file was saved.');
  });
});

describe('what a file would do with its tracks', () => {
  const none = { add: [], update: [], same: 0, newerHere: 0 };
  it('says how many tracks are new and how many are already here, and what the button does', () => {
    expect(importLines({ plan: { ...none, same: 8 }, skipped: 0, cut: 0, tracks: 3, trackPlan: { add: 0, same: 2, empty: 1 } })).toEqual([
      '8 waypoints are already on this phone and would be left as they are.',
      '2 tracks are already on this phone and would be left as they are.',
      '1 track in the file has no points and would be left out.',
    ]);
    expect(importLines({ plan: none, skipped: 0, cut: 0, tracks: 1, trackPlan: { add: 1, same: 0, empty: 0 } })).toEqual(['1 track is new to this phone and would be added.']);
    expect(importLines({ plan: none, skipped: 0, cut: 0, tracks: 0, trackPlan: { add: 0, same: 0, empty: 0 } })).toEqual(['The file holds no waypoints or tracks this app can read.']);
    expect(importButtonText(none, 2)).toBe('Add 2 tracks');
    expect(importButtonText({ ...none, add: [newWaypoint('a', { lng: 0, lat: 0, accuracyM: null, elevationM: null, source: 'map', time: null }, 'corner', new Date())] }, 1)).toBe('Add 1 waypoint and 1 track');
  });
});
