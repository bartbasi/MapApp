// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { BrowserFileSaver, checkOutFile, exportFileName } from './files-out';
import { photoStoreContract } from './photo-store-contract';
import { checkJpeg, checkPhotoId, MAX_PHOTO_BYTES, MemoryPhotoStore } from './photos';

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
