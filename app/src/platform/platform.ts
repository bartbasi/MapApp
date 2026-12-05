// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The one place where the app touches what differs between Android and a
// plain browser. Everything outside src/platform/ talks to this interface only,
// so the map core and the screens run unchanged on every platform (D3).

import type { Source } from 'pmtiles';
import type { DownloadJobs, Network, RemoteFiles } from '../downloads/contract';
import type { ArchiveEntry } from './archive-meta';
import type { DocumentStore } from './documents';
import type { FileSaver } from './files-out';
import type { PhotoStore } from './photos';
import type { TrackRecorder } from './tracks';
import type { WeatherGet } from '../wind/nws';

/** Installed tile archives and byte-range access to them (D5). */
export interface ArchiveAccess {
  /**
   * Every installed archive with its metadata: those that came with the app,
   * and those of every downloaded area that is complete (with `area` set).
   * An area that is still downloading is not listed.
   */
  list(): Promise<ArchiveEntry[]>;
  /** A byte-range reader for one archive, for the pmtiles library. */
  open(entry: ArchiveEntry): Source;
}

/** The phone's own settings pages, where a refused permission is turned back on. */
export interface SystemSettings {
  /** False where no settings page can be opened from the app (a browser). */
  readonly canOpen: boolean;
  /** Opens this app's settings page or the phone's Location page. True if it opened. */
  open(page: 'app' | 'location'): Promise<boolean>;
}

/** What offline downloads need from the platform (downloads/contract.ts, D33). */
export interface DownloadParts {
  readonly remote: RemoteFiles;
  readonly jobs: DownloadJobs;
  readonly network: Network;
}

export interface Platform {
  readonly kind: 'android' | 'browser';
  readonly archives: ArchiveAccess;
  readonly settings: SystemSettings;
  /** Absent where downloads are not possible; the screens then do not offer them. */
  readonly downloads?: DownloadParts;
  /**
   * The user's own documents, such as saved sketches (documents.ts, D9).
   * Absent where the platform has no store yet; the screens then keep
   * documents for the session only and say they will not be kept.
   */
  readonly documents?: DocumentStore;
  /**
   * The user's photos, such as a waypoint's (photos.ts, D45). Absent where
   * the platform has no store; the screens then keep photos for the session
   * only and say so.
   */
  readonly photos?: PhotoStore;
  /** Saves a file the app made where the user says (files-out.ts). Absent where that is not possible; the screens then do not offer an export. */
  readonly fileSaver?: FileSaver;
  /** Records tracks and keeps their points (tracks.ts, D46). Absent where there is no recorder; the screens then do not offer recording. */
  readonly tracks?: TrackRecorder;
  /** Makes the wind forecast's request to the National Weather Service (weather.ts, D13). Absent where it cannot be made; the screens then do not offer wind. */
  readonly weather?: WeatherGet;
}
