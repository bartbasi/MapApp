// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The user's saved sketches, kept as documents (platform/documents.ts): one
// document per sketch in the collection "sketches", its id the sketch's id,
// written by serializeSketch and read back by parseSavedSketch. A document
// that does not read as a sketch is listed as unreadable, with the reasons
// for the developer console, and can only be deleted.
//
// Beside them, one small document of view settings: which sketches the user
// has hidden from the map (a new sketch shows until it is hidden), and
// whether the user has read the notice that a sketch is not a survey.

import type { DocumentStore } from '../platform/documents';
import { parseSavedSketch, serializeSketch, type SavedSketch } from './saved-sketch';

export const SKETCH_COLLECTION = 'sketches';
export const SKETCH_VIEW_COLLECTION = 'sketch-view';
const VIEW_ID = 'view';

export type LibraryEntry = { id: string; ok: true; sketch: SavedSketch } | { id: string; ok: false; errors: string[] };

export interface SketchView {
  /** Ids of sketches the user hid from the map. */
  hidden: string[];
  /** The user has read the notice and said so. */
  noticeSeen: boolean;
}

export const DEFAULT_VIEW: SketchView = { hidden: [], noticeSeen: false };

/** Newest first; unreadable documents last, by id. */
export function sortEntries(entries: LibraryEntry[]): LibraryEntry[] {
  return [...entries].sort((a, b) => {
    if (a.ok !== b.ok) return a.ok ? -1 : 1;
    if (a.ok && b.ok) return b.sketch.updatedAt.localeCompare(a.sketch.updatedAt) || a.id.localeCompare(b.id);
    return a.id.localeCompare(b.id);
  });
}

/** Reads one stored document as a sketch. */
export function readEntry(id: string, text: string): LibraryEntry {
  const got = parseSavedSketch(text);
  if (!got.ok) return { id, ok: false, errors: got.errors };
  if (got.sketch.id !== id) return { id, ok: false, errors: [`sketch.id: ${got.sketch.id} is not the document's id ${id}`] };
  return { id, ok: true, sketch: got.sketch };
}

export class SketchLibrary {
  constructor(private readonly store: DocumentStore) {}

  /** True when saved sketches outlast the app closing. */
  get keeps(): boolean {
    return this.store.keeps;
  }

  async load(): Promise<LibraryEntry[]> {
    const docs = await this.store.list(SKETCH_COLLECTION);
    return sortEntries(docs.map((d) => readEntry(d.id, d.text)));
  }

  async save(s: SavedSketch): Promise<void> {
    await this.store.put(SKETCH_COLLECTION, s.id, serializeSketch(s));
  }

  async remove(id: string): Promise<void> {
    await this.store.delete(SKETCH_COLLECTION, id);
  }

  async loadView(): Promise<SketchView> {
    const text = await this.store.get(SKETCH_VIEW_COLLECTION, VIEW_ID);
    if (!text) return { ...DEFAULT_VIEW };
    try {
      const v = JSON.parse(text) as Partial<SketchView>;
      return {
        hidden: Array.isArray(v.hidden) ? v.hidden.filter((x): x is string => typeof x === 'string') : [],
        noticeSeen: v.noticeSeen === true,
      };
    } catch {
      return { ...DEFAULT_VIEW };
    }
  }

  async saveView(v: SketchView): Promise<void> {
    await this.store.put(SKETCH_VIEW_COLLECTION, VIEW_ID, JSON.stringify(v));
  }
}
