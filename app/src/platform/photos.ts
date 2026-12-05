// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The user's photos, such as the one attached to a waypoint (D9, D45). A
// photo is a JPEG kept under an id; the waypoint's document holds the id and
// the picture's size, never the picture.
//
// The page makes the JPEG itself before storing it (ui/waypoints/): the
// picture from the camera or the gallery is drawn smaller and encoded
// again, which also leaves behind everything the camera wrote into the file
// (the place it was taken, the phone's model). So a stored photo holds
// pixels and nothing else.
//
// The platform decides where photos live:
// - Android: files in the app's private storage, files/photos/<id>.jpg,
//   through the native "UserPhotos" plugin (android-photos.ts). Never on
//   shared storage, never in the gallery, never in the WebView's storage.
// - A desktop browser (a development tool only): the browser's IndexedDB,
//   or memory for the session where that is not available.
//
// Every store behaves as photos.test.ts states.

export interface PhotoStore {
  /** True when photos are kept after the app closes. */
  readonly keeps: boolean;
  /** Stores a JPEG under an id, replacing any photo with that id. */
  put(id: string, jpeg: Uint8Array): Promise<void>;
  /** The JPEG, or null when there is no such photo. */
  get(id: string): Promise<Uint8Array | null>;
  /** Removes a photo; does nothing if it is not there. */
  delete(id: string): Promise<void>;
  /** The id of every stored photo, in any order. */
  list(): Promise<string[]>;
}

const PHOTO_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

/** The largest photo a store takes: far more than a picture made smaller by the page needs. */
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

/** Throws unless an id is safe as a file name everywhere. */
export function checkPhotoId(id: string): void {
  if (!PHOTO_ID.test(id)) throw new Error(`not a photo id: ${JSON.stringify(id)}`);
}

/** Throws unless the bytes start as a JPEG does and are within the size a store takes. */
export function checkJpeg(bytes: Uint8Array): void {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Error('a photo must be a JPEG');
  if (bytes.length > MAX_PHOTO_BYTES) throw new Error('the photo is too large to keep');
}

/** Photos in memory, for the session only: where the platform has no store, and in tests. */
export class MemoryPhotoStore implements PhotoStore {
  readonly keeps = false;
  private readonly data = new Map<string, Uint8Array>();

  async put(id: string, jpeg: Uint8Array): Promise<void> {
    checkPhotoId(id);
    checkJpeg(jpeg);
    this.data.set(id, jpeg.slice());
  }

  async get(id: string): Promise<Uint8Array | null> {
    checkPhotoId(id);
    return this.data.get(id)?.slice() ?? null;
  }

  async delete(id: string): Promise<void> {
    checkPhotoId(id);
    this.data.delete(id);
  }

  async list(): Promise<string[]> {
    return [...this.data.keys()];
  }
}

/**
 * Photos in a browser's IndexedDB, one record per photo. For a desktop
 * browser during development only (see the top of this file).
 */
export class IndexedDbPhotoStore implements PhotoStore {
  readonly keeps = true;
  private db: Promise<IDBDatabase> | null = null;

  constructor(
    private readonly factory: IDBFactory,
    private readonly name = 'mapapp-photos',
  ) {}

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = this.factory.open(this.name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('photos');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('the photo store could not be opened'));
    });
    return this.db;
  }

  private async run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction('photos', mode);
      const req = work(tx.objectStore('photos'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? new Error('the photo store failed'));
      tx.onabort = () => reject(tx.error ?? new Error('the photo store failed'));
    });
  }

  async put(id: string, jpeg: Uint8Array): Promise<void> {
    checkPhotoId(id);
    checkJpeg(jpeg);
    await this.run('readwrite', (s) => s.put(jpeg.slice(), id));
  }

  async get(id: string): Promise<Uint8Array | null> {
    checkPhotoId(id);
    const got = await this.run<unknown>('readonly', (s) => s.get(id));
    return got instanceof Uint8Array ? got : null;
  }

  async delete(id: string): Promise<void> {
    checkPhotoId(id);
    await this.run('readwrite', (s) => s.delete(id));
  }

  async list(): Promise<string[]> {
    const keys = await this.run<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
    return keys.filter((k): k is string => typeof k === 'string' && PHOTO_ID.test(k));
  }
}
