// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What every photo store must do (photos.ts), as tests to run against each
// implementation. Used by photos.test.ts and android-photos.test.ts.

import { describe, expect, it } from 'vitest';
import type { PhotoStore } from './photos';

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
