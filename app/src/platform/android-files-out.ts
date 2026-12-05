// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Handing a file to the user on Android (files-out.ts, D45): the native
// "FilesOut" plugin (android/.../files/FilesOutPlugin.java) opens the
// system's own "save a file" screen and writes the text where the user says.

import { checkOutFile, type FileSaver, type OutFile } from './files-out';

/** The "FilesOut" native plugin, as the web app calls it. */
export interface FilesOutPlugin {
  saveText(o: { name: string; mime: string; text: string }): Promise<{ saved?: unknown }>;
}

export class NativeFileSaver implements FileSaver {
  constructor(private readonly plugin: FilesOutPlugin) {}

  async saveText(file: OutFile): Promise<'saved' | 'cancelled'> {
    checkOutFile(file);
    let r: { saved?: unknown };
    try {
      r = await this.plugin.saveText({ name: file.name, mime: file.mime, text: file.text });
    } catch (e) {
      if (e instanceof Error) throw e;
      const m = typeof e === 'object' && e !== null ? (e as { message?: unknown }).message : undefined;
      throw new Error(typeof m === 'string' ? m : String(e));
    }
    return r?.saved === true ? 'saved' : 'cancelled';
  }
}
