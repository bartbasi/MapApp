// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { JPEG_QUALITY, MAX_SIDE_PX, MAX_SOURCE_BYTES, PhotoPrepError, READ_RETRY_MS, fitSize, photoProblemText, preparePhoto, readPicked, type PhotoCodec, type Picture } from './prepare-photo';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

class FakePicture implements Picture {
  closed = false;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {}
  close() {
    this.closed = true;
  }
}

function codec(o: { width?: number; height?: number; decodeFails?: boolean; out?: Uint8Array | null } = {}) {
  const pictures: FakePicture[] = [];
  const drawn: { width: number; height: number; quality: number }[] = [];
  const c: PhotoCodec<FakePicture> = {
    async decode() {
      if (o.decodeFails) throw new Error('not a picture');
      const p = new FakePicture(o.width ?? 4000, o.height ?? 3000);
      pictures.push(p);
      return p;
    },
    async encode(_p, width, height, quality) {
      drawn.push({ width, height, quality });
      const out = o.out === undefined ? JPEG : o.out;
      return out ? new Blob([out.slice()], { type: 'image/jpeg' }) : null;
    },
  };
  return { c, pictures, drawn };
}

const file = (size = 1000) => new Blob([new Uint8Array(size)]);

describe('the size a photo is kept at', () => {
  it('makes the longer side at most 1600 pixels and keeps the shape', () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitSize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitSize(4032, 1908)).toEqual({ width: 1600, height: 757 });
  });

  it('never makes a small picture larger, nor a side zero', () => {
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitSize(16000, 2)).toEqual({ width: MAX_SIDE_PX, height: 1 });
  });
});

describe('making the photo a waypoint keeps', () => {
  it('draws the picture again, smaller, as a new JPEG, and closes the picture', async () => {
    const { c, pictures, drawn } = codec();
    const got = await preparePhoto(file(), c);
    expect(got).toEqual({ jpeg: JPEG, width: 1600, height: 1200 });
    expect(drawn).toEqual([{ width: 1600, height: 1200, quality: JPEG_QUALITY }]);
    expect(pictures[0]!.closed).toBe(true);
  });

  it('refuses a file too large to open, before opening it', async () => {
    const { c, pictures } = codec();
    await expect(preparePhoto(file(MAX_SOURCE_BYTES + 1), c)).rejects.toMatchObject({ problem: 'too-large' });
    expect(pictures).toEqual([]);
  });

  it('says when the picture cannot be opened', async () => {
    const { c } = codec({ decodeFails: true });
    await expect(preparePhoto(file(), c)).rejects.toMatchObject({ problem: 'decode' });
  });

  it('says when the picture cannot be encoded, or the result is not a JPEG, and still closes it', async () => {
    for (const out of [null, new Uint8Array([0x89, 0x50, 0x4e, 0x47])]) {
      const { c, pictures } = codec({ out });
      await expect(preparePhoto(file(), c)).rejects.toMatchObject({ problem: 'encode' });
      expect(pictures[0]!.closed).toBe(true);
    }
  });

  it('decodes from a copy read into memory, not from the picked file itself', async () => {
    const seen: Blob[] = [];
    const { c } = codec();
    const decode = c.decode.bind(c);
    c.decode = async (b) => {
      seen.push(b);
      return decode(b);
    };
    const picked = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
    await preparePhoto(picked, c);
    expect(seen).toHaveLength(1);
    expect(seen[0]).not.toBe(picked);
    expect(seen[0]!.type).toBe('image/jpeg');
    expect(new Uint8Array(await seen[0]!.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('reads a picked file a second time, after a short wait, when the first read fails (an Android content address)', async () => {
    let reads = 0;
    const flaky = { size: 3, type: 'image/jpeg', arrayBuffer: async () => (++reads === 1 ? Promise.reject(new Error('not ready')) : new Uint8Array([7, 8, 9]).buffer) } as unknown as Blob;
    const waits: number[] = [];
    const copy = await readPicked(flaky, async (ms) => void waits.push(ms));
    expect(reads).toBe(2);
    expect(waits).toEqual([READ_RETRY_MS]);
    expect(new Uint8Array(await copy.arrayBuffer())).toEqual(new Uint8Array([7, 8, 9]));
    // A first read that comes back empty for a file that is not empty is tried again too.
    let tries = 0;
    const empty = { size: 3, type: '', arrayBuffer: async () => (++tries === 1 ? new ArrayBuffer(0) : new Uint8Array([1, 2, 3]).buffer) } as unknown as Blob;
    expect((await readPicked(empty, async () => {})).size).toBe(3);
  });

  it('gives up after two failed reads with a read problem, and keeps the decode problem for a file that is not a picture', async () => {
    const broken = { size: 3, type: '', arrayBuffer: async () => Promise.reject(new Error('gone')) } as unknown as Blob;
    const { c, pictures } = codec();
    await expect(preparePhoto(broken, c, async () => {})).rejects.toMatchObject({ problem: 'read' });
    expect(pictures).toEqual([]);
    const notAPicture = codec({ decodeFails: true });
    await expect(preparePhoto(file(), notAPicture.c, async () => {})).rejects.toMatchObject({ problem: 'decode' });
  });

  it('tells the user in plain words, and says the waypoint is unchanged when the store failed', () => {
    expect(photoProblemText(new PhotoPrepError('decode'))).toMatch(/could not be opened/);
    expect(photoProblemText(new PhotoPrepError('too-large'))).toMatch(/too large/);
    expect(photoProblemText(new PhotoPrepError('read'))).toBe('The picture could not be read from the phone. Try choosing it again.');
    expect(photoProblemText(new PhotoPrepError('encode'))).toMatch(/Try again/);
    expect(photoProblemText(new Error('disk full'))).toMatch(/could not be stored on this phone\. The waypoint has not changed/);
  });
});
