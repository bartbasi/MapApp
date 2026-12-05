// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The point log of a recorded track (D10, D46): a text file the recorder
// only ever adds lines to. On Android the native foreground service writes
// it by itself, with the screen off and the web app asleep
// (android/.../tracks/TrackLog.java writes exactly this format). The web app
// reads it, a piece at a time while a recording runs.
//
// THE FORMAT. UTF-8 text, one record a line, each line ended by "\n":
//
//   mapapp-track 1                          the first line
//   S <time>                                a run starts: recording began or went on after a pause
//   P <time> <lat> <lng> <acc> <alt> <spd>  a point
//   E <time>                                the run ends: a pause or the stop
//
// <time> is milliseconds since 1970 (UTC). <lat> and <lng> are degrees with
// seven decimals. <acc> is the accuracy in meters, <alt> meters above sea
// level and <spd> meters a second; each is "-" when it is not known (the
// phone did not give it, or the point came from a file).
//
// A track that came from a file with no times has 0 for every time.
//
// READING IT, WHATEVER HAPPENED TO THE RECORDER
//
// - A last line with no "\n" is a line still being written, or one cut off
//   when the phone died. It is held back until its end arrives, and never
//   read as a point.
// - A run with no E line was cut off (the app killed, the battery out). It
//   ends at its last point. An S while a run is open ends the open run the
//   same way and starts a new one.
// - A P before any S starts a run at that point's time.
// - A line that does not read (a wrong number, a place off the earth, a
//   time before the point ahead of it) is left out and counted. A line of a
//   kind this version does not know is left out without counting, so a
//   later version may add kinds.

export const TRACK_LOG_HEADER = 'mapapp-track 1';

export interface LoggedPoint {
  timeMs: number;
  lat: number;
  lng: number;
  /** Meters; null when not known. */
  accuracyM: number | null;
  /** Meters above sea level; null when the phone did not give it. */
  altitudeM: number | null;
  /** Meters a second; null when the phone did not give it. */
  speedMps: number | null;
}

/** An unbroken stretch of recording. */
export interface LoggedRun {
  startMs: number;
  /** When the run was ended by a pause or the stop; null while it is open, or when it was cut off. */
  endMs: number | null;
  points: LoggedPoint[];
}

/** What has been read of a log so far. Feed it more text as the file grows. */
export interface TrackLogState {
  /** The first line has been seen and is this format. */
  header: boolean;
  /** The first line is something else: nothing in the file is read. */
  foreign: boolean;
  runs: LoggedRun[];
  /** The last run has no E line yet. */
  open: boolean;
  /** Lines left out because they did not read. */
  skipped: number;
  /** The start of a line whose end has not arrived. */
  rest: string;
}

export function emptyTrackLog(): TrackLogState {
  return { header: false, foreign: false, runs: [], open: false, skipped: 0, rest: '' };
}

const INT = /^\d{1,15}$/;
const NUM = /^-?\d{1,6}(\.\d{1,9})?$/;

function num(s: string | undefined): number | null {
  return s !== undefined && NUM.test(s) ? Number(s) : null;
}

function optional(s: string | undefined): number | null | undefined {
  if (s === '-') return null;
  const v = num(s);
  return v === null ? undefined : v;
}

function lastTime(run: LoggedRun): number {
  const p = run.points[run.points.length - 1];
  return p ? p.timeMs : run.startMs;
}

function readLine(state: TrackLogState, line: string): number {
  if (!state.header) {
    if (line === TRACK_LOG_HEADER) state.header = true;
    else state.foreign = true;
    return 0;
  }
  const parts = line.split(' ');
  const kind = parts[0];
  if (kind !== 'S' && kind !== 'P' && kind !== 'E') return 0;
  const timeMs = parts[1] !== undefined && INT.test(parts[1]) ? Number(parts[1]) : null;
  if (timeMs === null) {
    state.skipped++;
    return 0;
  }
  const current = state.open ? state.runs[state.runs.length - 1] : undefined;

  if (kind === 'S') {
    if (parts.length !== 2) {
      state.skipped++;
      return 0;
    }
    state.runs.push({ startMs: timeMs, endMs: null, points: [] });
    state.open = true;
    return 0;
  }

  if (kind === 'E') {
    if (parts.length !== 2 || !current) {
      if (parts.length !== 2) state.skipped++;
      return 0;
    }
    // A clock that went back never gives a run that ends before its last point.
    current.endMs = Math.max(timeMs, lastTime(current));
    state.open = false;
    return 0;
  }

  const lat = num(parts[2]);
  const lng = num(parts[3]);
  const accuracyM = optional(parts[4]);
  const altitudeM = optional(parts[5]);
  const speedMps = optional(parts[6]);
  if (
    parts.length !== 7 ||
    lat === null ||
    lng === null ||
    accuracyM === undefined ||
    altitudeM === undefined ||
    speedMps === undefined ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    (accuracyM !== null && accuracyM < 0) ||
    (speedMps !== null && speedMps < 0)
  ) {
    state.skipped++;
    return 0;
  }
  let run = current;
  if (!run) {
    run = { startMs: timeMs, endMs: null, points: [] };
    state.runs.push(run);
    state.open = true;
  } else if (timeMs < lastTime(run)) {
    state.skipped++;
    return 0;
  }
  run.points.push({ timeMs, lat, lng, accuracyM, altitudeM, speedMps });
  return 1;
}

/**
 * Reads more of a log: the text that follows what was fed before. Changes
 * the state given and returns how many points were added.
 */
export function feedTrackLog(state: TrackLogState, chunk: string): number {
  if (state.foreign) return 0;
  const text = state.rest + chunk;
  let added = 0;
  let from = 0;
  for (;;) {
    const nl = text.indexOf('\n', from);
    if (nl < 0) break;
    const line = text.slice(from, nl).replace(/\r$/, '');
    from = nl + 1;
    added += readLine(state, line);
    if (state.foreign) {
      state.rest = '';
      return 0;
    }
  }
  state.rest = text.slice(from);
  return added;
}

/** Reads a whole log. */
export function parseTrackLog(text: string): TrackLogState {
  const state = emptyTrackLog();
  feedTrackLog(state, text);
  return state;
}

function fixed(v: number, digits: number): string {
  return v.toFixed(digits);
}

function optionalText(v: number | null, digits: number): string {
  return v === null ? '-' : fixed(v, digits);
}

/** One point as its line, without the line end. The same digits as the native recorder writes. */
export function pointLine(p: LoggedPoint): string {
  return `P ${p.timeMs} ${fixed(p.lat, 7)} ${fixed(p.lng, 7)} ${optionalText(p.accuracyM, 1)} ${optionalText(p.altitudeM, 1)} ${optionalText(p.speedMps, 2)}`;
}

/**
 * Runs as a log, for a track that did not come from the recorder (an
 * imported one). A run with no end time is written as ending at its last
 * point.
 */
export function writeTrackLog(runs: readonly LoggedRun[]): string {
  const lines = [TRACK_LOG_HEADER];
  for (const run of runs) {
    lines.push(`S ${run.startMs}`);
    for (const p of run.points) lines.push(pointLine(p));
    lines.push(`E ${run.endMs ?? lastTime(run)}`);
  }
  return lines.join('\n') + '\n';
}
