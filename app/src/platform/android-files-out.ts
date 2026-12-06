// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Handing a file to the user on Android (files-out.ts, D45): the native
// "FilesOut" plugin (android/.../files/FilesOutPlugin.java) opens the
// system's own "save a file" screen and writes the text where the user says.

import { checkOutFile, type FileSaver, type OutFile } from './files-out';

/**
 * The "FilesOut" native plugin, as the web app calls it. The text goes over
 * first, in parts (begin, then append), and saveText opens the screen with
 * the name alone. The text must not ride in the call that opens the screen:
 * Capacitor keeps that call's options in the activity's saved state, and
 * Android ends the app when a saved state passes about 1 MB. A two-hour
 * track did that.
 */
export interface FilesOutPlugin {
  begin(): Promise<unknown>;
  append(o: { text: string }): Promise<unknown>;
  saveText(o: { name: string; mime: string }): Promise<{ saved?: unknown }>;
}

/** The most characters one bridge message carries. */
export const PART_CHARS = 200_000;

/** A text cut into parts of at most `size` characters, never between the two halves of a character pair. */
export function textParts(text: string, size: number): string[] {
  if (!Number.isInteger(size) || size < 2) throw new Error('a part holds at least two characters');
  const parts: string[] = [];
  let at = 0;
  while (at < text.length) {
    let end = Math.min(at + size, text.length);
    const last = text.charCodeAt(end - 1);
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end--;
    parts.push(text.slice(at, end));
    at = end;
  }
  return parts;
}

export class NativeFileSaver implements FileSaver {
  /** One file at a time: the native side holds one text. */
  private busy = false;

  constructor(
    private readonly plugin: FilesOutPlugin,
    private readonly partChars = PART_CHARS,
  ) {}

  async saveText(file: OutFile): Promise<'saved' | 'cancelled'> {
    checkOutFile(file);
    if (this.busy) throw new Error('Another file is being saved. Try again when it is done.');
    this.busy = true;
    let r: { saved?: unknown };
    try {
      await this.plugin.begin();
      for (const part of textParts(file.text, this.partChars)) await this.plugin.append({ text: part });
      r = await this.plugin.saveText({ name: file.name, mime: file.mime });
    } catch (e) {
      if (e instanceof Error) throw e;
      const m = typeof e === 'object' && e !== null ? (e as { message?: unknown }).message : undefined;
      throw new Error(typeof m === 'string' ? m : String(e));
    } finally {
      this.busy = false;
    }
    return r?.saved === true ? 'saved' : 'cancelled';
  }
}
