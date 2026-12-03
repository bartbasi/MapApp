// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The user's documents on Android (documents.ts, D9, D41): files in the app's
// private storage, files/documents/<collection>/<id>.json, kept by the native
// "UserDocuments" plugin (android/.../documents/UserDocumentsPlugin.java).
// Names and JSON are checked here first, and the native side checks the
// names again, so nothing the web app sends can name a path outside that
// folder.

import { checkName, type DocumentStore, type StoredDocument } from './documents';

/** The "UserDocuments" native plugin, as the web app calls it. */
export interface UserDocumentsPlugin {
  list(o: { collection: string }): Promise<{ documents: Array<{ id: string; text: string; readable?: boolean }> }>;
  get(o: { collection: string; id: string }): Promise<{ found: boolean; text?: string }>;
  put(o: { collection: string; id: string; text: string }): Promise<void>;
  delete(o: { collection: string; id: string }): Promise<void>;
}

function asError(e: unknown): Error {
  if (e instanceof Error) return e;
  if (typeof e === 'object' && e !== null && typeof (e as { message?: unknown }).message === 'string') {
    return new Error((e as { message: string }).message);
  }
  return new Error(String(e));
}

/** A DocumentStore over the native plugin. Documents are kept after the app closes. */
export class NativeDocumentStore implements DocumentStore {
  readonly keeps = true;

  constructor(private readonly plugin: UserDocumentsPlugin) {}

  async list(collection: string): Promise<StoredDocument[]> {
    checkName(collection);
    let rows: Array<{ id: unknown; text: unknown }>;
    try {
      rows = (await this.plugin.list({ collection })).documents;
    } catch (e) {
      throw asError(e);
    }
    const out: StoredDocument[] = [];
    for (const row of Array.isArray(rows) ? rows : []) {
      if (typeof row?.id !== 'string') continue;
      try {
        checkName(collection, row.id);
      } catch {
        continue;
      }
      // A file the native side could not read whole is still listed, with what it could read, so it can be deleted.
      out.push({ id: row.id, text: typeof row.text === 'string' ? row.text : '' });
    }
    return out;
  }

  async get(collection: string, id: string): Promise<string | null> {
    checkName(collection, id);
    try {
      const r = await this.plugin.get({ collection, id });
      return r.found && typeof r.text === 'string' ? r.text : null;
    } catch (e) {
      throw asError(e);
    }
  }

  async put(collection: string, id: string, text: string): Promise<void> {
    checkName(collection, id);
    try {
      JSON.parse(text);
    } catch {
      throw new Error('a document must be JSON text');
    }
    try {
      await this.plugin.put({ collection, id, text });
    } catch (e) {
      throw asError(e);
    }
  }

  async delete(collection: string, id: string): Promise<void> {
    checkName(collection, id);
    try {
      await this.plugin.delete({ collection, id });
    } catch (e) {
      throw asError(e);
    }
  }
}
