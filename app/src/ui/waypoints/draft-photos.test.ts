// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { newWaypoint, type Waypoint } from '../../waypoints/waypoint';
import type { WaypointEntry } from '../../waypoints/waypoint-library';
import { DraftPhotos, unusedPhotos } from './draft-photos';

function setup() {
  const dropped: string[] = [];
  return { photos: new DraftPhotos((id) => dropped.push(id)), dropped };
}

const at = { lng: -88.9, lat: 39.8, accuracyM: null, elevationM: null, source: 'map' as const, time: null };
function wp(id: string, photo: string | null): Waypoint {
  const w = newWaypoint(id, at, 'corner', new Date('2026-12-05T12:00:00Z'));
  return { ...w, photo: photo ? { id: photo, width: 10, height: 10 } : null };
}

describe('photos while a waypoint is edited', () => {
  it('keeps the saved photo until the waypoint is saved with another', () => {
    const { photos, dropped } = setup();
    photos.begin('old');
    photos.added('new1', 'old');
    expect(dropped).toEqual([]);
    photos.savedWith('new1');
    expect(dropped).toEqual(['old']);
  });

  it('never deletes the saved photo when the edit is thrown away or the save fails', () => {
    const { photos, dropped } = setup();
    photos.begin('old');
    photos.removed('old');
    photos.added('new1', null);
    // A failed save changes nothing here: the edit goes on.
    expect(dropped).toEqual([]);
    photos.thrownAway();
    expect(dropped).toEqual(['new1']);
  });

  it('deletes a photo taken in the form as soon as it is replaced or removed', () => {
    const { photos, dropped } = setup();
    photos.begin(null);
    photos.added('a', null);
    photos.added('b', 'a');
    expect(dropped).toEqual(['a']);
    photos.removed('b');
    expect(dropped).toEqual(['a', 'b']);
    photos.savedWith(null);
    expect(dropped).toEqual(['a', 'b']);
  });

  it('deletes the saved photo when the waypoint is saved with none', () => {
    const { photos, dropped } = setup();
    photos.begin('old');
    photos.removed('old');
    photos.savedWith(null);
    expect(dropped).toEqual(['old']);
  });

  it('keeps everything when the waypoint is saved with its own photo', () => {
    const { photos, dropped } = setup();
    photos.begin('old');
    photos.savedWith('old');
    expect(dropped).toEqual([]);
  });

  it('knows which photos are pending, so the clean-up at start leaves them', () => {
    const { photos } = setup();
    photos.begin(null);
    photos.added('p', null);
    expect(photos.isPending('p')).toBe(true);
    expect(photos.isPending('q')).toBe(false);
  });
});

describe('photos no waypoint points at', () => {
  const entries: WaypointEntry[] = [
    { id: 'a', ok: true, waypoint: wp('a', 'pa') },
    { id: 'b', ok: true, waypoint: wp('b', null) },
  ];

  it('are the stored ones no waypoint names, leaving pending ones', () => {
    expect(unusedPhotos(entries, ['pa', 'x', 'y'], (id) => id === 'y')).toEqual(['x']);
  });

  it('are none when a waypoint could not be read', () => {
    expect(unusedPhotos([...entries, { id: 'c', ok: false, errors: ['bad'] }], ['pa', 'x'], () => false)).toEqual([]);
  });
});
