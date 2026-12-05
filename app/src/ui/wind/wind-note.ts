// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Whether the user has seen and confirmed what a wind forecast sends
// (WIND_PRIVACY_NOTE, D21). One small document, the way the sketch tool
// remembers its notice. A document that does not read counts as not
// confirmed, so the note is shown again rather than skipped.

import type { DocumentStore } from '../../platform/documents';

export const WIND_NOTE_COLLECTION = 'wind-view';
const NOTE_ID = 'view';

export async function readNoteSeen(store: DocumentStore): Promise<boolean> {
  const text = await store.get(WIND_NOTE_COLLECTION, NOTE_ID);
  if (!text) return false;
  try {
    const v = JSON.parse(text) as { noteSeen?: unknown };
    return v !== null && typeof v === 'object' && v.noteSeen === true;
  } catch {
    return false;
  }
}

export async function saveNoteSeen(store: DocumentStore): Promise<void> {
  await store.put(WIND_NOTE_COLLECTION, NOTE_ID, JSON.stringify({ noteSeen: true }));
}
