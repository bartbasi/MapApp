// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The user's own documents: small JSON documents in named collections, each
// with an id (D9, D41). The first user is the sketch tool: one document per
// sketch in the collection "sketches", serialized and read by
// sketch/saved-sketch.ts. The store keeps the text as given and never reads
// inside it, so a document a later version cannot read is still listed and
// can still be deleted.
//
// The platform decides where documents live:
// - Android: files in the app's private storage, through the native store
//   (android-documents.ts and the UserDocuments plugin), built to the contract
//   under "For the native developer" below. On a platform with no store the
//   screens keep documents for the session only (MemoryDocumentStore) and
//   say so.
// - A desktop browser: the browser's own storage (browser.ts). A desktop
//   browser is only a development tool. D9 rules out the WebView's storage
//   for user data on the phone, so the Android build must never use it.
//
// FOR THE NATIVE DEVELOPER
//
// Implement DocumentStore in src/platform/android.ts over a Capacitor plugin
// (suggested name "UserDocuments") and set `documents` on androidPlatform,
// with `keeps: true`. The contract:
// - A collection is a folder and a document is a file, for example
//   <filesDir>/documents/<collection>/<id>.json in the app's private storage
//   (Context.getFilesDir()), never on shared storage and never in the
//   WebView's storage. Names are checked by checkName() before any call,
//   so they are safe as file names: lower case letters, digits and hyphens
//   for a collection, and letters, digits, hyphens and underscores for an id.
// - put writes the whole text, UTF-8, atomically: write a temporary file in
//   the same folder, flush it, then rename it over the old one, so a crash
//   or a full disk never leaves half a document. It creates the folder if
//   needed. A put of an existing id replaces it.
// - get gives the text, or null if there is no such document.
// - list gives every document of a collection with its id and text, in
//   any order (the screens sort them), and an empty list for a collection
//   that does not exist. A file that cannot be read as UTF-8 text is still
//   listed, with its text as far as it could be read, so the user can delete
//   it. Files that are not "<id>.json" (temporary files) are left out.
// - delete removes the document, and does nothing if it is not there.
// - Errors (no space, storage failure) reject the promise with a message.
// - Documents are small (a sketch is a few kilobytes); no paging is needed.
// - Android backup: decide with the owner whether these files are included
//   (D9). Until then, leave them out of backup.
// The unit tests in documents.test.ts state the behaviour every store must
// have; run them against the native store's TypeScript side as well.

export interface StoredDocument {
  id: string;
  /** The document as stored: JSON text. */
  text: string;
}

export interface DocumentStore {
  /** True when documents are kept after the app closes; false for a store that lasts the session only. */
  readonly keeps: boolean;
  list(collection: string): Promise<StoredDocument[]>;
  get(collection: string, id: string): Promise<string | null>;
  /** Stores JSON text under an id, replacing any document with that id. */
  put(collection: string, id: string, text: string): Promise<void>;
  delete(collection: string, id: string): Promise<void>;
}

const COLLECTION_NAME = /^[a-z][a-z0-9-]{0,39}$/;
const ID_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

/** Throws unless a collection name and an id are safe as folder and file names everywhere. */
export function checkName(collection: string, id?: string): void {
  if (!COLLECTION_NAME.test(collection)) throw new Error(`not a collection name: ${JSON.stringify(collection)}`);
  if (id !== undefined && !ID_NAME.test(id)) throw new Error(`not a document id: ${JSON.stringify(id)}`);
}

/** Throws unless the text is JSON. */
function checkJson(text: string): void {
  try {
    JSON.parse(text);
  } catch {
    throw new Error('a document must be JSON text');
  }
}

/** A document id that is new with near certainty: the time and some randomness. */
export function newDocumentId(): string {
  const rand = new Uint8Array(6);
  crypto.getRandomValues(rand);
  return `${Date.now().toString(36)}-${[...rand].map((b) => b.toString(36).padStart(2, '0')).join('')}`;
}

/** Documents in memory, for the session only: where the platform has no store, and in tests. */
export class MemoryDocumentStore implements DocumentStore {
  readonly keeps = false;
  private readonly data = new Map<string, Map<string, string>>();

  async list(collection: string): Promise<StoredDocument[]> {
    checkName(collection);
    return [...(this.data.get(collection) ?? new Map<string, string>())].map(([id, text]) => ({ id, text }));
  }

  async get(collection: string, id: string): Promise<string | null> {
    checkName(collection, id);
    return this.data.get(collection)?.get(id) ?? null;
  }

  async put(collection: string, id: string, text: string): Promise<void> {
    checkName(collection, id);
    checkJson(text);
    let c = this.data.get(collection);
    if (!c) this.data.set(collection, (c = new Map()));
    c.set(id, text);
  }

  async delete(collection: string, id: string): Promise<void> {
    checkName(collection, id);
    this.data.get(collection)?.delete(id);
  }
}

/** The part of the Web Storage interface the browser store uses. */
export interface KeyValueStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Documents in a browser's own storage, one key per document. For a desktop
 * browser during development only (see the top of this file).
 */
export class WebStorageDocumentStore implements DocumentStore {
  readonly keeps = true;

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly prefix = 'mapapp.documents/',
  ) {}

  private key(collection: string, id: string): string {
    return `${this.prefix}${collection}/${id}`;
  }

  async list(collection: string): Promise<StoredDocument[]> {
    checkName(collection);
    const head = `${this.prefix}${collection}/`;
    const out: StoredDocument[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const k = this.storage.key(i);
      if (!k?.startsWith(head)) continue;
      const text = this.storage.getItem(k);
      if (text !== null) out.push({ id: k.slice(head.length), text });
    }
    return out;
  }

  async get(collection: string, id: string): Promise<string | null> {
    checkName(collection, id);
    return this.storage.getItem(this.key(collection, id));
  }

  async put(collection: string, id: string, text: string): Promise<void> {
    checkName(collection, id);
    checkJson(text);
    this.storage.setItem(this.key(collection, id), text);
  }

  async delete(collection: string, id: string): Promise<void> {
    checkName(collection, id);
    this.storage.removeItem(this.key(collection, id));
  }
}
