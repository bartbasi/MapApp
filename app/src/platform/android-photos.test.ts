// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The Android photo store's and file saver's TypeScript sides, over stand-ins
// for the native plugins that behave as UserPhotosPlugin.java and
// FilesOutPlugin.java do (their own checks, rejections with a message).

import { describe, expect, it } from 'vitest';
import { NativeFileSaver, PART_CHARS, textParts, type FilesOutPlugin } from './android-files-out';
import { NativePhotoStore, type UserPhotosPlugin } from './android-photos';
import { fromBase64, toBase64 } from './base64';
import { photoStoreContract, tinyJpeg } from './photo-store-contract';

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

/** Files by id, with the native side's checks. */
class FakeNative implements UserPhotosPlugin {
  readonly files = new Map<string, string>();
  calls: string[] = [];
  failNext: unknown = null;
  /** What list() answers instead of the ids, to act a broken native side. */
  listAnswer: unknown = undefined;

  private begin(what: string, id?: string) {
    this.calls.push(id === undefined ? what : `${what} ${id}`);
    const f = this.failNext;
    this.failNext = null;
    if (f !== null) throw f;
    if (id !== undefined && !ID.test(id)) throw { message: 'not a photo id', code: 'bad-photo' };
  }

  async put({ id, base64 }: { id: string; base64: string }) {
    this.begin('put', id);
    const b = fromBase64(base64);
    if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) throw { message: 'a photo must be a JPEG', code: 'bad-photo' };
    this.files.set(id, base64);
  }

  async get({ id }: { id: string }) {
    this.begin('get', id);
    const base64 = this.files.get(id);
    return base64 === undefined ? { found: false } : { found: true, base64 };
  }

  async delete({ id }: { id: string }) {
    this.begin('delete', id);
    this.files.delete(id);
  }

  async list() {
    this.begin('list');
    return { ids: this.listAnswer === undefined ? [...this.files.keys()] : this.listAnswer };
  }
}

photoStoreContract('NativePhotoStore', () => new NativePhotoStore(new FakeNative()));

describe('the Android photo store', () => {
  it('keeps photos after the app closes', () => {
    expect(new NativePhotoStore(new FakeNative()).keeps).toBe(true);
  });

  it('checks the id and the bytes before the native side is asked', async () => {
    const native = new FakeNative();
    const s = new NativePhotoStore(native);
    await expect(s.put('../x', tinyJpeg())).rejects.toThrow(/not a photo id/);
    await expect(s.put('ok', new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(/JPEG/);
    await expect(s.get('a/b')).rejects.toThrow(/not a photo id/);
    await expect(s.delete('a.jpg')).rejects.toThrow(/not a photo id/);
    expect(native.calls).toEqual([]);
  });

  it('sends the bytes as base64 and reads them back', async () => {
    const native = new FakeNative();
    const s = new NativePhotoStore(native);
    const jpeg = tinyJpeg(70000);
    await s.put('p1', jpeg);
    expect(native.files.get('p1')).toBe(toBase64(jpeg));
    expect(await s.get('p1')).toEqual(jpeg);
  });

  it("turns the native side's rejection into an Error with its message", async () => {
    const native = new FakeNative();
    const s = new NativePhotoStore(native);
    for (const op of [() => s.put('a', tinyJpeg()), () => s.get('a'), () => s.delete('a'), () => s.list()]) {
      native.failNext = { message: "The phone's storage is full: ENOSPC", code: 'storage' };
      const e = await op().then(
        () => null,
        (x: unknown) => x,
      );
      expect(e).toBeInstanceOf(Error);
      expect((e as Error).message).toBe("The phone's storage is full: ENOSPC");
    }
  });

  it('says so when a stored photo does not decode', async () => {
    const native = new FakeNative();
    native.files.set('bad', '***not base64***');
    await expect(new NativePhotoStore(native).get('bad')).rejects.toThrow(/photo bad could not be read/);
  });

  it('lists only ids that are safe, whatever the native side answers', async () => {
    const native = new FakeNative();
    const s = new NativePhotoStore(native);
    native.listAnswer = ['good', '../bad', 7, null, 'also_good'];
    expect(await s.list()).toEqual(['good', 'also_good']);
    native.listAnswer = 'nonsense';
    expect(await s.list()).toEqual([]);
  });
});

describe('the Android file saver', () => {
  const file = { name: 'mapapp-waypoints-2026-12-05.gpx', mime: 'application/gpx+xml', text: '<gpx/>' };

  function saver(answer: () => Promise<{ saved?: unknown }>, partChars?: number) {
    const calls: unknown[] = [];
    const plugin: FilesOutPlugin = {
      begin: async () => void calls.push('begin'),
      append: async (o) => void calls.push(o.text),
      saveText: (o) => {
        calls.push(o);
        return answer();
      },
    };
    return { saver: new NativeFileSaver(plugin, partChars), calls };
  }

  it('answers "saved" only when the native side says the file was written', async () => {
    const yes = saver(async () => ({ saved: true }));
    expect(await yes.saver.saveText(file)).toBe('saved');
    expect(yes.calls).toEqual(['begin', '<gpx/>', { name: file.name, mime: file.mime }]);
    expect(await saver(async () => ({ saved: false })).saver.saveText(file)).toBe('cancelled');
    expect(await saver(async () => ({})).saver.saveText(file)).toBe('cancelled');
    expect(await saver(async () => ({ saved: 'yes' })).saver.saveText(file)).toBe('cancelled');
  });

  it('hands the text over in parts before the screen opens, and never in the call that opens it', async () => {
    // A two-hour track is about 525,000 characters. In the call that opens the screen it ended the app.
    const text = `<gpx>${'<trkpt lat="39.9" lon="-88.9"/>'.repeat(17_000)}</gpx>`;
    const s = saver(async () => ({ saved: true }));
    expect(await s.saver.saveText({ ...file, text })).toBe('saved');
    const parts = s.calls.slice(1, -1) as string[];
    expect(s.calls[0]).toBe('begin');
    expect(parts.length).toBe(Math.ceil(text.length / PART_CHARS));
    expect(parts.every((p) => p.length <= PART_CHARS)).toBe(true);
    expect(parts.join('')).toBe(text);
    const last = s.calls[s.calls.length - 1];
    expect(last).toEqual({ name: file.name, mime: file.mime });
    expect(JSON.stringify(last).length).toBeLessThan(200);
  });

  it('saves an empty text as a file with nothing in it', async () => {
    const s = saver(async () => ({ saved: true }));
    expect(await s.saver.saveText({ ...file, text: '' })).toBe('saved');
    expect(s.calls).toEqual(['begin', { name: file.name, mime: file.mime }]);
  });

  it('refuses a bad name before the native side is asked', async () => {
    const s = saver(async () => ({ saved: true }));
    await expect(s.saver.saveText({ ...file, name: '../x.gpx' })).rejects.toThrow(/file name/);
    expect(s.calls).toEqual([]);
  });

  it("turns the native side's rejection into an Error with its message", async () => {
    const s = saver(async () => {
      throw { message: 'The file could not be written: ENOSPC', code: 'storage' };
    });
    await expect(s.saver.saveText(file)).rejects.toThrow('The file could not be written: ENOSPC');
  });

  it('saves one file at a time, and is free again after a failure', async () => {
    let release: (v: { saved?: unknown }) => void = () => {};
    const s = saver(() => new Promise((resolve) => (release = resolve)));
    const first = s.saver.saveText(file);
    await expect(s.saver.saveText(file)).rejects.toThrow(/Another file/);
    release({ saved: true });
    expect(await first).toBe('saved');
    const failing = saver(async () => {
      throw { message: 'no' };
    });
    await expect(failing.saver.saveText(file)).rejects.toThrow('no');
    await expect(failing.saver.saveText(file)).rejects.toThrow('no');
  });
});

describe('cutting a text into parts', () => {
  it('gives the whole text back in order', () => {
    expect(textParts('abcdefg', 3)).toEqual(['abc', 'def', 'g']);
    expect(textParts('abcdef', 3)).toEqual(['abc', 'def']);
    expect(textParts('', 3)).toEqual([]);
  });

  it('never cuts between the two halves of a character pair', () => {
    const tree = '\u{1F332}';
    const text = `ab${tree}cd${tree}${tree}e`;
    for (const size of [2, 3, 4, 5]) {
      const parts = textParts(text, size);
      expect(parts.join('')).toBe(text);
      for (const p of parts) {
        expect(p.length).toBeLessThanOrEqual(size);
        const first = p.charCodeAt(0);
        const last = p.charCodeAt(p.length - 1);
        expect(first >= 0xdc00 && first <= 0xdfff).toBe(false);
        expect(last >= 0xd800 && last <= 0xdbff).toBe(false);
      }
    }
  });

  it('refuses a part size that could not hold a pair', () => {
    expect(() => textParts('abc', 1)).toThrow();
  });
});
