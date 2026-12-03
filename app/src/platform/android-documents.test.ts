// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The Android document store's TypeScript side, held to what documents.test.ts
// asks of every store, over a stand-in for the native plugin that behaves as
// UserDocumentsPlugin.java does (its own name checks, rejections with a message).

import { describe, expect, it } from 'vitest';
import { NativeDocumentStore, type UserDocumentsPlugin } from './android-documents';

const COLLECTION = /^[a-z][a-z0-9-]{0,39}$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

/** Files by "<collection>/<id>.json", with the native side's checks. */
class FakeNative implements UserDocumentsPlugin {
  readonly files = new Map<string, { text: string; readable: boolean }>();
  calls: string[] = [];
  failNext: unknown = null;

  private check(collection: string, id?: string) {
    if (!COLLECTION.test(collection)) throw { message: `not a collection name: "${collection}"`, code: 'bad-name' };
    if (id !== undefined && !ID.test(id)) throw { message: `not a document id: "${id}"`, code: 'bad-name' };
  }

  private failure() {
    const f = this.failNext;
    this.failNext = null;
    if (f !== null) throw f;
  }

  async list({ collection }: { collection: string }) {
    this.calls.push(`list ${collection}`);
    this.failure();
    this.check(collection);
    const head = `${collection}/`;
    const documents = [...this.files]
      .filter(([k]) => k.startsWith(head))
      .map(([k, v]) => ({ id: k.slice(head.length, -'.json'.length), text: v.text, readable: v.readable }));
    return { documents };
  }

  async get({ collection, id }: { collection: string; id: string }) {
    this.calls.push(`get ${collection}/${id}`);
    this.failure();
    this.check(collection, id);
    const f = this.files.get(`${collection}/${id}.json`);
    return f ? { found: true, text: f.text } : { found: false };
  }

  async put({ collection, id, text }: { collection: string; id: string; text: string }) {
    this.calls.push(`put ${collection}/${id}`);
    this.failure();
    this.check(collection, id);
    this.files.set(`${collection}/${id}.json`, { text, readable: true });
  }

  async delete({ collection, id }: { collection: string; id: string }) {
    this.calls.push(`delete ${collection}/${id}`);
    this.failure();
    this.check(collection, id);
    this.files.delete(`${collection}/${id}.json`);
  }
}

describe('the Android document store', () => {
  it('puts, gets, lists and deletes by id, collection by collection', async () => {
    const s = new NativeDocumentStore(new FakeNative());
    expect(await s.list('sketches')).toEqual([]);
    expect(await s.get('sketches', 'a1')).toBeNull();
    await s.put('sketches', 'a1', '{"n":1}');
    await s.put('sketches', 'b2', '{"n":2}');
    await s.put('settings', 'a1', '{"other":true}');
    expect(await s.get('sketches', 'a1')).toBe('{"n":1}');
    expect((await s.list('sketches')).sort((a, b) => a.id.localeCompare(b.id))).toEqual([
      { id: 'a1', text: '{"n":1}' },
      { id: 'b2', text: '{"n":2}' },
    ]);
    await s.put('sketches', 'a1', '{"n":3}');
    expect(await s.get('sketches', 'a1')).toBe('{"n":3}');
    await s.delete('sketches', 'a1');
    await s.delete('sketches', 'not-there');
    expect(await s.list('sketches')).toEqual([{ id: 'b2', text: '{"n":2}' }]);
    expect(await s.get('settings', 'a1')).toBe('{"other":true}');
  });

  it('refuses text that is not JSON, and unsafe names, before the native side is asked', async () => {
    const native = new FakeNative();
    const s = new NativeDocumentStore(native);
    await expect(s.put('sketches', 'a1', 'not json')).rejects.toThrow('JSON');
    await expect(s.put('Sketches', 'a1', '{}')).rejects.toThrow('collection');
    await expect(s.put('sketches', '../a1', '{}')).rejects.toThrow('id');
    await expect(s.get('sketches', 'a/b')).rejects.toThrow('id');
    await expect(s.delete('sketches', '.hidden')).rejects.toThrow('id');
    await expect(s.list('')).rejects.toThrow('collection');
    expect(native.calls).toEqual([]);
  });

  it('keeps a document that a later reader may not understand, as it was given', async () => {
    const s = new NativeDocumentStore(new FakeNative());
    await s.put('sketches', 'odd', '{"format":"mapapp-sketch","version":99}');
    expect(await s.list('sketches')).toEqual([{ id: 'odd', text: '{"format":"mapapp-sketch","version":99}' }]);
  });

  it('lists a file the phone could not read whole, so the user can delete it', async () => {
    const native = new FakeNative();
    native.files.set('sketches/bad.json', { text: '{"a":�}', readable: false });
    native.files.set('sketches/gone.json', { text: '', readable: false });
    const s = new NativeDocumentStore(native);
    expect((await s.list('sketches')).sort((a, b) => a.id.localeCompare(b.id))).toEqual([
      { id: 'bad', text: '{"a":�}' },
      { id: 'gone', text: '' },
    ]);
    await s.delete('sketches', 'bad');
    expect(native.files.has('sketches/bad.json')).toBe(false);
  });

  it('leaves out a row whose id is not a safe name, whatever the native side sends', async () => {
    const native: UserDocumentsPlugin = {
      list: async () => ({ documents: [{ id: '../x', text: '{}' }, { id: 'ok', text: '{}' }, { id: 5 as unknown as string, text: '{}' }] }),
      get: async () => ({ found: false }),
      put: async () => undefined,
      delete: async () => undefined,
    };
    expect(await new NativeDocumentStore(native).list('sketches')).toEqual([{ id: 'ok', text: '{}' }]);
  });

  it('rejects with the native message when storage fails', async () => {
    const native = new FakeNative();
    const s = new NativeDocumentStore(native);
    native.failNext = { message: "The phone's storage is full: write failed: ENOSPC (No space left on device)", code: 'storage' };
    await expect(s.put('sketches', 'a1', '{}')).rejects.toThrow("The phone's storage is full");
    native.failNext = new Error('could not delete document a1');
    await expect(s.delete('sketches', 'a1')).rejects.toThrow('could not delete');
    native.failNext = 'odd failure';
    await expect(s.list('sketches')).rejects.toThrow('odd failure');
    native.failNext = { message: 'document a1 cannot be read' };
    await expect(s.get('sketches', 'a1')).rejects.toBeInstanceOf(Error);
  });

  it('says documents outlast the session', () => {
    expect(new NativeDocumentStore(new FakeNative()).keeps).toBe(true);
  });
});
