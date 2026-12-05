// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Making the JPEG a waypoint keeps from a picture the user took or chose
// (D45). The picture is opened, turned upright as the camera said, drawn so
// its longer side is at most MAX_SIDE_PX, and encoded again as a JPEG. Only
// the pixels survive: everything the camera wrote into the file, the place it
// was taken included, is left behind. This is deliberate; do not copy the
// original file's bytes into the store.
//
// The browser parts (decoding, the canvas) are passed in, so the steps can be
// tested without a browser.

import { checkJpeg } from '../../platform/photos';

export const MAX_SIDE_PX = 1600;
export const JPEG_QUALITY = 0.82;
/** A picture file larger than this is not opened: no camera makes one, and decoding it could take all the memory. */
export const MAX_SOURCE_BYTES = 60 * 1000 * 1000;

export interface PreparedPhoto {
  jpeg: Uint8Array;
  width: number;
  height: number;
}

export type PhotoProblem = 'too-large' | 'decode' | 'encode';

export class PhotoPrepError extends Error {
  constructor(
    readonly problem: PhotoProblem,
    cause?: unknown,
  ) {
    super(`the photo could not be prepared: ${problem}`, { cause });
  }
}

/** The size to draw a picture at: the longer side at most `max`, never enlarged, at least 1 pixel. */
export function fitSize(width: number, height: number, max = MAX_SIDE_PX): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

export interface Picture {
  readonly width: number;
  readonly height: number;
  close(): void;
}

export interface PhotoCodec<P extends Picture = Picture> {
  /** Opens a picture file, upright. */
  decode(file: Blob): Promise<P>;
  /** Draws it at a size and encodes a JPEG. */
  encode(picture: P, width: number, height: number, quality: number): Promise<Blob | null>;
}

/** The browser's own decoder and a canvas. */
export const browserCodec: PhotoCodec<ImageBitmap> = {
  decode: (file) => createImageBitmap(file, { imageOrientation: 'from-image' }),
  encode(picture, width, height, quality) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(picture, 0, 0, width, height);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  },
};

export async function preparePhoto<P extends Picture>(file: Blob, codec: PhotoCodec<P>): Promise<PreparedPhoto> {
  if (file.size > MAX_SOURCE_BYTES) throw new PhotoPrepError('too-large');
  let picture: P;
  try {
    picture = await codec.decode(file);
  } catch (e) {
    throw new PhotoPrepError('decode', e);
  }
  try {
    if (!(picture.width > 0 && picture.height > 0)) throw new PhotoPrepError('decode');
    const size = fitSize(picture.width, picture.height);
    let blob: Blob | null;
    try {
      blob = await codec.encode(picture, size.width, size.height, JPEG_QUALITY);
    } catch (e) {
      throw new PhotoPrepError('encode', e);
    }
    if (!blob) throw new PhotoPrepError('encode');
    const jpeg = new Uint8Array(await blob.arrayBuffer());
    try {
      checkJpeg(jpeg);
    } catch (e) {
      throw new PhotoPrepError('encode', e);
    }
    return { jpeg, ...size };
  } finally {
    picture.close();
  }
}

/** What to tell the user when a photo could not be added. The waypoint is not changed in any of these cases. */
export function photoProblemText(e: unknown): string {
  const problem = e instanceof PhotoPrepError ? e.problem : 'store';
  switch (problem) {
    case 'too-large':
      return 'This picture’s file is too large to open. Try another picture.';
    case 'decode':
      return 'This picture could not be opened. It may not be a photo. Try another picture.';
    case 'encode':
      return 'The photo could not be made ready to keep. Try again.';
    default:
      return 'The photo could not be stored on this phone. The waypoint has not changed. Try again.';
  }
}
