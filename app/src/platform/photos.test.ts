// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { BrowserFileSaver, checkOutFile, exportFileName } from './files-out';
import { checkJpeg, checkPhotoId, MAX_PHOTO_BYTES, MemoryPhotoStore, type PhotoStore } from './photos';

/** The smallest thing that starts as a JPEG does. */
export function tinyJpeg(extra = 0): Uint8Array {
  const b = new Uint8Array(6 + extra);
  b.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  for (let i = 6; i < b.length; i++) b[i] = i % 251;
  return b;
}

/** What every photo store must do. Run against each implementation. */
export function photoStoreContract(name: string, make: () => PhotoStore): void {
  describe(`${name}: the photo store contract`, () => {
    it('gives back the bytes it was given, and null for a photo it does not have', async () => {
      const s = make();
      const jpeg = tinyJpeg(1000);
      await s.put('ph-1', jpeg);
      expect(await s.get('ph-1')).toEqual(jpeg);
      expect(await s.get('ph-2')).toBeNull();
    });

    it('replaces a photo with the same id', async () => {
      const s = make();
      await s.put('a', tinyJpeg(10));
      await s.put('a', tinyJpeg(20));
      expect((await s.get('a'))?.length).toBe(26);
      expect(await s.list()).toEqual(['a']);
    });

    it('lists and deletes, and deleting twice is no error', async () => {
      const s = make();
      await s.put('a', tinyJpeg());
      await s.put('b', tinyJpeg());
      expect((await s.list()).sort()).toEqual(['a', 'b']);
      await s.delete('a');
      await s.delete('a');
      expect(await s.list()).toEqual(['b']);
    });

    it('refuses an id that could be a path, and bytes that are not a JPEG', async () => {
      const s = make();
      await expect(s.put('../a', tinyJpeg())).rejects.toThrow(/not a photo id/);
      await expect(s.get('a/b')).rejects.toThrow(/not a photo id/);
      await expect(s.delete('')).rejects.toThrow(/not a photo id/);
      await expect(s.put('a', new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).rejects.toThrow(/JPEG/);
      await expect(s.put('a', new Uint8Array())).rejects.toThrow(/JPEG/);
      expect(await s.list()).toEqual([]);
    });

    it('does not share memory with the caller', async () => {
      const s = make();
      const jpeg = tinyJpeg(4);
      await s.put('a', jpeg);
      jpeg[7] = 99;
      const got = await s.get('a');
      expect(got?.[7]).not.toBe(99);
    });
  });
}

photoStoreContract('MemoryPhotoStore', () => new MemoryPhotoStore());

describe('photo checks', () => {
  it('takes ids that are safe as file names only', () => {
    for (const ok of ['a', 'mhx2k1-0a1b2c', 'A_b-9']) expect(() => checkPhotoId(ok)).not.toThrow();
    for (const bad of ['', '-a', 'a.jpg', 'a b', 'x'.repeat(81)]) expect(() => checkPhotoId(bad), bad).toThrow();
  });

  it('refuses a photo larger than a store takes', () => {
    const big = new Uint8Array(MAX_PHOTO_BYTES + 1);
    big.set([0xff, 0xd8, 0xff]);
    expect(() => checkJpeg(big)).toThrow(/too large/);
  });
});

describe('a file handed to the user', () => {
  it('is named for what it holds and the day', () => {
    expect(exportFileName('waypoints', new Date(2026, 11, 5, 23, 59), 'gpx')).toBe('mapapp-waypoints-2026-12-05.gpx');
    expect(exportFileName('waypoints', new Date(2027, 0, 9), 'geojson')).toBe('mapapp-waypoints-2027-01-09.geojson');
  });

  it('refuses a name that could be a path and a type that is not one', () => {
    const ok = { name: 'mapapp-waypoints-2026-12-05.gpx', mime: 'application/gpx+xml', text: '' };
    expect(() => checkOutFile(ok)).not.toThrow();
    for (const name of ['', '../a.gpx', 'a/b.gpx', 'a..gpx', '.hidden', 'a b.gpx']) expect(() => checkOutFile({ ...ok, name }), name).toThrow(/file name/);
    expect(() => checkOutFile({ ...ok, mime: 'gpx' })).toThrow(/file type/);
  });

  it('leaves a browser as a download of the whole text, as UTF-8', async () => {
    const made: Blob[] = [];
    const clicks: Array<[string, string]> = [];
    const saver = new BrowserFileSaver({
      createObjectURL: (b) => (made.push(b), 'blob:1'),
      revokeObjectURL: () => undefined,
      click: (url, name) => void clicks.push([url, name]),
    });
    const text = '<gpx>café</gpx>';
    expect(await saver.saveText({ name: 'a.gpx', mime: 'application/gpx+xml', text })).toBe('saved');
    expect(clicks).toEqual([['blob:1', 'a.gpx']]);
    expect(made[0]?.type).toBe('application/gpx+xml;charset=utf-8');
    expect(await made[0]?.text()).toBe(text);
    await expect(saver.saveText({ name: '../a.gpx', mime: 'application/gpx+xml', text })).rejects.toThrow(/file name/);
  });
});
