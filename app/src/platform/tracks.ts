// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Recording a track and keeping its points (D10, D46).
//
// A track's points are a log the recorder only adds to, in the format at the
// top of tracks/track-log.ts. The recorder writes it; the web app reads it,
// a piece at a time while a recording runs, and never writes points itself.
// The track's name, notes and color are a document like a waypoint's
// (tracks/track.ts); only the points live here.
//
// The platform decides who records:
// - Android: a native foreground service ("Tracks" plugin, android-tracks.ts)
//   that listens to the GPS and writes the log by itself, so recording goes
//   on with the screen off and the web app asleep. Logs are files in the
//   app's private storage, files/tracks/<id>.log.
// - A desktop browser (a development tool only): MemoryTrackRecorder below,
//   which the page feeds with the fixes it gets and which forgets
//   everything when the page closes.
//
// Every recorder behaves as tracks.test.ts states.

export type RecorderState = 'idle' | 'recording' | 'paused';

/**
 * Why recording is not going as asked: the location permission is missing
 * or was taken away; the phone's Location switch is off; a point could not
 * be written; Android would not let the recording run in the background.
 */
export type RecorderProblem = 'denied' | 'location-off' | 'storage' | 'not-allowed';

export interface RecorderStatus {
  state: RecorderState;
  /** The track being recorded or paused; null when idle. */
  id: string | null;
  /** The recording was cut off because the app's process was ended; the track is paused until the user goes on or stops. */
  interrupted: boolean;
  problem: RecorderProblem | null;
}

export interface RecorderChange extends RecorderStatus {
  /** True when this change is only that points were added. */
  points: boolean;
}

/** A request the recorder will not carry out. */
export class RecorderRefusal extends Error {
  constructor(
    /** "busy": another track is being recorded, or the request is for the track being recorded. */
    readonly code: 'busy' | 'bad-request' | RecorderProblem,
    message: string,
  ) {
    super(message);
    this.name = 'RecorderRefusal';
  }
}

/** A piece of a point log. */
export interface LogChunk {
  /** Whole lines only. */
  text: string;
  /** Where to read from next. */
  next: number;
  /** Nothing more was in the log after this piece when it was read. */
  end: boolean;
}

/** A fix as the page has it, for a recorder the page feeds. */
export interface FedFix {
  timeMs: number;
  lat: number;
  lng: number;
  accuracyM: number | null;
  speedMps: number | null;
}

export interface TrackRecorder {
  /** True when tracks are kept after the app closes. */
  readonly keeps: boolean;
  /** True when recording goes on with the screen off. */
  readonly background: boolean;

  status(): Promise<RecorderStatus>;
  /** Begins recording into a track's log: a new track, or a new run of one that has a log. Rejects with a RecorderRefusal. */
  start(id: string): Promise<RecorderStatus>;
  /** Ends the run; the track stays active and can go on. */
  pause(): Promise<RecorderStatus>;
  /** Starts a new run of the paused track. Rejects with a RecorderRefusal. */
  resume(): Promise<RecorderStatus>;
  /** Ends the recording. The log stays. */
  stop(): Promise<RecorderStatus>;

  /** Reads a track's log from a place given by an earlier read (0 for the start). A track with no log reads as empty. */
  read(id: string, from: number): Promise<LogChunk>;
  /** Stores a whole log, for a track that came from a file. Refused for the track being recorded. */
  write(id: string, text: string): Promise<void>;
  /** Removes a track's log; does nothing if there is none. Refused for the track being recorded. */
  delete(id: string): Promise<void>;
  /** The id of every track with a log. */
  list(): Promise<string[]>;

  /** Hears every change of state and, about once a second at most, that points were added. Returns how to stop hearing. */
  onChange(listener: (change: RecorderChange) => void): () => void;

  /** Only where the page must hand the recorder its fixes (a browser). Absent where the recorder listens to the GPS itself. */
  feed?(fix: FedFix): void;
}

const TRACK_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

/** Throws unless an id is safe as a file name everywhere. */
export function checkTrackId(id: string): void {
  if (typeof id !== 'string' || !TRACK_ID.test(id)) throw new RecorderRefusal('bad-request', 'not a track id');
}

export function isTrackId(id: unknown): id is string {
  return typeof id === 'string' && TRACK_ID.test(id);
}
