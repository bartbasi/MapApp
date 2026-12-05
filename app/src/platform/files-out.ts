// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Handing a file the app made to the user: an export of waypoints and
// tracks (the brief: they "move in and out as GPX and GeoJSON files").
//
// The user says where the file goes. The app never writes to shared storage
// on its own and never sends a file anywhere.
// - Android: the system's own "save a file" screen
//   (ACTION_CREATE_DOCUMENT), through the native "FilesOut" plugin
//   (android-files-out.ts). It needs no storage permission, because the
//   user picks the place.
// - A desktop browser: an ordinary download.
//
// Reading a file in needs nothing from the platform: the page's own file
// picker gives the text, on Android too.

export interface OutFile {
  /** The file name offered, with its ending: letters, digits, dots, hyphens and underscores only. */
  name: string;
  /** For example "application/gpx+xml". */
  mime: string;
  text: string;
}

export interface FileSaver {
  /**
   * Asks the user where to save a text file, and writes it there as UTF-8.
   * Resolves "saved" once it is written whole, or "cancelled" if the user
   * backed out. Rejects with a message if it could not be written.
   */
  saveText(file: OutFile): Promise<'saved' | 'cancelled'>;
}

const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

/** Throws unless a file is one the app may offer. */
export function checkOutFile(file: OutFile): void {
  if (!FILE_NAME.test(file.name) || file.name.includes('..')) throw new Error(`not a file name: ${JSON.stringify(file.name)}`);
  if (!/^[a-z]+\/[a-z0-9.+-]+$/.test(file.mime)) throw new Error(`not a file type: ${JSON.stringify(file.mime)}`);
}

/** A file name for an export: what it holds, the day, and the ending. */
export function exportFileName(what: string, when: Date, ending: 'gpx' | 'geojson'): string {
  const day = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}`;
  return `mapapp-${what}-${day}.${ending}`;
}

/** What the browser saver needs from the page. */
export interface DownloadDom {
  createObjectURL(blob: Blob): string;
  revokeObjectURL(url: string): void;
  /** Starts a download of a URL under a name. */
  click(url: string, name: string): void;
}

/** Saves through an ordinary browser download. The browser gives no word on whether the user kept the file, so it always answers "saved". */
export class BrowserFileSaver implements FileSaver {
  constructor(private readonly dom: DownloadDom) {}

  async saveText(file: OutFile): Promise<'saved' | 'cancelled'> {
    checkOutFile(file);
    const url = this.dom.createObjectURL(new Blob([file.text], { type: `${file.mime};charset=utf-8` }));
    try {
      this.dom.click(url, file.name);
    } finally {
      // The download has the blob by now or within the moment; let it go afterwards.
      setTimeout(() => this.dom.revokeObjectURL(url), 60_000);
    }
    return 'saved';
  }
}
