// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Browser implementation: archives come from the web server that serves the
// app, read with ordinary HTTP Range requests. During development that server
// is the Vite plugin in vite-plugins/archive-server.ts.
//
// In a development build the browser can also download areas, through the
// stand-in in browser-downloads.ts, which keeps them in memory. A production
// browser build offers no downloads (Platform.downloads is absent).

import { FetchSource } from 'pmtiles';
import { archivePath, parseArchiveMeta, type ArchiveEntry } from './archive-meta';
import { createBrowserDownloads, passThroughUrl } from './browser-downloads';
import { WebStorageDocumentStore, type DocumentStore } from './documents';
import { BrowserFileSaver, type FileSaver } from './files-out';
import { IndexedDbPhotoStore, type PhotoStore } from './photos';
import type { ArchiveAccess, Platform, SystemSettings } from './platform';
import { MemoryTrackRecorder } from '../tracks/memory-recorder';
import { browserWeatherGet } from './weather';

/** The download stand-in, in development builds only. The whole branch is left out of a production build. */
const standIn = import.meta.env.DEV ? createBrowserDownloads() : undefined;

async function served(): Promise<ArchiveEntry[]> {
  const res = await fetch('/_tiles/index.json', { cache: 'no-store' });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`archive index request failed with status ${res.status}`);
  const body = (await res.json()) as { archives?: unknown };
  if (!Array.isArray(body.archives)) return [];
  const out: ArchiveEntry[] = [];
  for (const raw of body.archives as Array<{ meta?: unknown }>) {
    try {
      const meta = parseArchiveMeta(raw.meta);
      out.push({ county: meta.county, layer: meta.layer, meta });
    } catch (e) {
      console.warn('skipped an archive with bad metadata:', (e as Error).message);
    }
  }
  return out;
}

const browserArchives: ArchiveAccess = {
  async list() {
    return [...(standIn?.archives() ?? []), ...(await served())];
  },
  open(entry) {
    if (entry.area !== undefined) {
      const source = standIn?.jobs.open(entry);
      if (!source) throw new Error(`area ${entry.area} has no archive ${entry.county}/${entry.layer}`);
      return source;
    }
    return new FetchSource(new URL(archivePath(entry.county, entry.layer), location.origin).href);
  },
};

/** A web page cannot open the browser's or the system's settings. */
const browserSettings: SystemSettings = {
  canOpen: false,
  open: async () => false,
};

/**
 * The user's documents in the browser's own storage. A desktop browser is
 * only a development tool, so this is acceptable here; on the phone D9 rules
 * the WebView's storage out for user data (documents.ts). A page opened with
 * ?noStore runs with no store at all, to check the screens that say
 * sketches will not be kept.
 */
function browserDocuments(): DocumentStore | undefined {
  try {
    if (new URLSearchParams(location.search).has('noStore')) return undefined;
    return new WebStorageDocumentStore(window.localStorage);
  } catch {
    return undefined;
  }
}

const documents = browserDocuments();

/** The user's photos in the browser's IndexedDB, for development (photos.ts). With ?noStore there is none, as for documents. */
function browserPhotos(): PhotoStore | undefined {
  try {
    if (new URLSearchParams(location.search).has('noStore') || typeof indexedDB === 'undefined') return undefined;
    return new IndexedDbPhotoStore(indexedDB);
  } catch {
    return undefined;
  }
}

const photos = browserPhotos();

/** An export file leaves a browser as an ordinary download (files-out.ts). */
const fileSaver: FileSaver = new BrowserFileSaver({
  createObjectURL: (blob) => URL.createObjectURL(blob),
  revokeObjectURL: (url) => URL.revokeObjectURL(url),
  click(url, name) {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.append(a);
    a.click();
    a.remove();
  },
});

export const browserPlatform: Platform = {
  kind: 'browser',
  archives: browserArchives,
  settings: browserSettings,
  ...(standIn ? { downloads: standIn.parts } : {}),
  ...(documents ? { documents } : {}),
  ...(photos ? { photos } : {}),
  fileSaver,
  // A stand-in the page feeds with its fixes; it records only while the page is open and keeps nothing (tracks.ts).
  tracks: new MemoryTrackRecorder(),
  // In development the request goes through the development server (vite-plugins/remote-pass-through.ts);
  // the page's own rules let it talk to no other host. A built page for a browser has no wind.
  ...(import.meta.env.DEV ? { weather: browserWeatherGet((url, init) => fetch(passThroughUrl(url), init)) } : {}),
};
