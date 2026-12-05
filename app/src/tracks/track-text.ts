// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The words the track screens show. Kept apart from the screens so they
// are tested, and so the same thing is always said the same way.

import type { RecorderProblem, RecorderStatus } from '../platform/tracks';
import type { Track } from './track';

/** A length of recording: "45 sec", "12 min", "1 h 05 min", "26 h 10 min". */
export function durationText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** A running clock for the recording bar: "0:07", "12:34", "1:05:09". */
export function clockText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const s = String(seconds % 60).padStart(2, '0');
  const m = Math.floor(seconds / 60) % 60;
  const h = Math.floor(seconds / 3600);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** The name a track is shown by: its own, or the day and time it was made. */
export function trackDisplayName(t: Pick<Track, 'name' | 'createdAt' | 'origin'>): string {
  if (t.name) return t.name;
  const d = new Date(t.createdAt);
  const day = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return t.origin === 'import' ? `Track from a file, ${day}` : `Track of ${day}, ${time}`;
}

/** Why recording is not going as asked, with what the user can do. */
export function problemText(problem: RecorderProblem): string {
  switch (problem) {
    case 'denied':
      return "This app may not use the phone's precise location. Allow it in the phone's settings, then go on.";
    case 'location-off':
      return 'Location is switched off on this phone. Recording goes on by itself when you switch it back on.';
    case 'storage':
      return "A point could not be saved. The phone's storage may be full. Free some space, then go on.";
    case 'not-allowed':
      return 'Android stopped the recording while the app was closed. Go on to record again, or stop to finish the track.';
  }
}

/** The one line that says what the recorder is doing. */
export function statusText(status: Pick<RecorderStatus, 'state' | 'interrupted'>): string {
  if (status.state === 'recording') return 'Recording';
  if (status.state === 'paused') return status.interrupted ? 'Recording was cut off. The track is paused.' : 'Paused';
  return 'Not recording';
}

/** Said once, before the first recording, where the platform records with the screen off. */
export const BACKGROUND_NOTE = 'Recording goes on with the screen off. A notice stays at the top of the phone while it runs. Your path is saved on this phone only.';

/** Said where the platform records only while the page is open (a desktop browser). */
export const FOREGROUND_ONLY_NOTE = 'In a browser a track is recorded only while this page is open, and is not kept when it closes.';
