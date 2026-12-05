// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The user's photos on Android (photos.ts, D9, D45): files in the app's
// private storage, files/photos/<id>.jpg, kept by the native "UserPhotos"
// plugin (android/.../photos/UserPhotosPlugin.java). Ids and bytes are
// checked here first, and the native side checks them again. Bytes cross the
// bridge as base64 text, because the bridge carries only JSON.

import { fromBase64, toBase64 } from './base64';
import { checkJpeg, checkPhotoId, type PhotoStore } from './photos';

/** The "UserPhotos" native plugin, as the web app calls it. */
export interface UserPhotosPlugin {
  put(o: { id: string; base64: string }): Promise<void>;
  get(o: { id: string }): Promise<{ found: boolean; base64?: string }>;
  delete(o: { id: string }): Promise<void>;
  list(): Promise<{ ids: unknown }>;
}

function asError(e: unknown): Error {
  if (e instanceof Error) return e;
  if (typeof e === 'object' && e !== null && typeof (e as { message?: unknown }).message === 'string') {
    return new Error((e as { message: string }).message);
  }
  return new Error(String(e));
}

/** A PhotoStore over the native plugin. Photos are kept after the app closes. */
export class NativePhotoStore implements PhotoStore {
  readonly keeps = true;

  constructor(private readonly plugin: UserPhotosPlugin) {}

  async put(id: string, jpeg: Uint8Array): Promise<void> {
    checkPhotoId(id);
    checkJpeg(jpeg);
    try {
      await this.plugin.put({ id, base64: toBase64(jpeg) });
    } catch (e) {
      throw asError(e);
    }
  }

  async get(id: string): Promise<Uint8Array | null> {
    checkPhotoId(id);
    let r: { found: boolean; base64?: string };
    try {
      r = await this.plugin.get({ id });
    } catch (e) {
      throw asError(e);
    }
    if (!r.found || typeof r.base64 !== 'string') return null;
    try {
      return fromBase64(r.base64);
    } catch {
      throw new Error(`photo ${id} could not be read`);
    }
  }

  async delete(id: string): Promise<void> {
    checkPhotoId(id);
    try {
      await this.plugin.delete({ id });
    } catch (e) {
      throw asError(e);
    }
  }

  async list(): Promise<string[]> {
    let ids: unknown;
    try {
      ids = (await this.plugin.list()).ids;
    } catch (e) {
      throw asError(e);
    }
    const out: string[] = [];
    for (const id of Array.isArray(ids) ? ids : []) {
      if (typeof id !== 'string') continue;
      try {
        checkPhotoId(id);
      } catch {
        continue;
      }
      out.push(id);
    }
    return out;
  }
}
