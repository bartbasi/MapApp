// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The track recorder on Android (tracks.ts, D10, D46): the native "Tracks"
// plugin (android/.../tracks/TracksPlugin.java) over a foreground service
// that listens to the GPS and writes each track's point log by itself.
// This file only passes requests on and makes the answers safe to use.

import type { PluginListenerHandle } from '@capacitor/core';
import { checkTrackId, isTrackId, RecorderRefusal, type LogChunk, type RecorderChange, type RecorderProblem, type RecorderStatus, type TrackRecorder } from './tracks';

/** The "Tracks" native plugin, as the web app calls it. */
export interface TracksPlugin {
  status(): Promise<unknown>;
  start(o: { id: string }): Promise<unknown>;
  pause(): Promise<unknown>;
  resume(): Promise<unknown>;
  stop(): Promise<unknown>;
  read(o: { id: string; from: number }): Promise<{ text?: unknown; next?: unknown; end?: unknown }>;
  write(o: { id: string; text: string }): Promise<void>;
  delete(o: { id: string }): Promise<void>;
  list(): Promise<{ ids?: unknown }>;
  addListener(event: 'change', listener: (status: unknown) => void): Promise<PluginListenerHandle>;
}

const PROBLEMS: readonly RecorderProblem[] = ['denied', 'location-off', 'storage', 'not-allowed'];
const CODES: readonly RecorderRefusal['code'][] = ['busy', 'bad-request', ...PROBLEMS];

/** The native side's status, with anything unexpected read as the safe value. */
export function readStatus(v: unknown): RecorderChange {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const state = o['state'] === 'recording' || o['state'] === 'paused' ? o['state'] : 'idle';
  const id = isTrackId(o['id']) ? o['id'] : null;
  return {
    // A recorder that names no track has nothing to record into.
    state: id === null ? 'idle' : state,
    id: state === 'idle' ? null : id,
    interrupted: o['interrupted'] === true,
    problem: PROBLEMS.includes(o['problem'] as RecorderProblem) ? (o['problem'] as RecorderProblem) : null,
    points: o['points'] === true,
  };
}

function refusal(e: unknown): RecorderRefusal {
  if (e instanceof RecorderRefusal) return e;
  const o = (typeof e === 'object' && e !== null ? e : {}) as { message?: unknown; code?: unknown };
  const message = typeof o.message === 'string' ? o.message : String(e);
  const code = CODES.includes(o.code as RecorderRefusal['code']) ? (o.code as RecorderRefusal['code']) : 'storage';
  return new RecorderRefusal(code, message);
}

function statusOnly(c: RecorderChange): RecorderStatus {
  return { state: c.state, id: c.id, interrupted: c.interrupted, problem: c.problem };
}

export class NativeTrackRecorder implements TrackRecorder {
  readonly keeps = true;
  readonly background = true;

  constructor(private readonly plugin: TracksPlugin) {}

  private async ask(call: () => Promise<unknown>): Promise<RecorderStatus> {
    try {
      return statusOnly(readStatus(await call()));
    } catch (e) {
      throw refusal(e);
    }
  }

  status(): Promise<RecorderStatus> {
    return this.ask(() => this.plugin.status());
  }

  async start(id: string): Promise<RecorderStatus> {
    checkTrackId(id);
    return this.ask(() => this.plugin.start({ id }));
  }

  pause(): Promise<RecorderStatus> {
    return this.ask(() => this.plugin.pause());
  }

  resume(): Promise<RecorderStatus> {
    return this.ask(() => this.plugin.resume());
  }

  stop(): Promise<RecorderStatus> {
    return this.ask(() => this.plugin.stop());
  }

  async read(id: string, from: number): Promise<LogChunk> {
    checkTrackId(id);
    if (!Number.isInteger(from) || from < 0) throw new RecorderRefusal('bad-request', 'not a place in the log');
    let r: { text?: unknown; next?: unknown; end?: unknown };
    try {
      r = await this.plugin.read({ id, from });
    } catch (e) {
      throw refusal(e);
    }
    const text = typeof r?.text === 'string' ? r.text : '';
    const next = typeof r?.next === 'number' && Number.isInteger(r.next) && r.next >= from ? r.next : from;
    // An answer that neither moves on nor ends would be asked for again for ever: treat it as the end.
    return { text, next, end: r?.end === true || (next === from && text === '') };
  }

  async write(id: string, text: string): Promise<void> {
    checkTrackId(id);
    try {
      await this.plugin.write({ id, text });
    } catch (e) {
      throw refusal(e);
    }
  }

  async delete(id: string): Promise<void> {
    checkTrackId(id);
    try {
      await this.plugin.delete({ id });
    } catch (e) {
      throw refusal(e);
    }
  }

  async list(): Promise<string[]> {
    let ids: unknown;
    try {
      ids = (await this.plugin.list()).ids;
    } catch (e) {
      throw refusal(e);
    }
    return (Array.isArray(ids) ? ids : []).filter(isTrackId);
  }

  onChange(listener: (change: RecorderChange) => void): () => void {
    let handle: PluginListenerHandle | null = null;
    let stopped = false;
    void this.plugin
      .addListener('change', (s) => {
        if (!stopped) listener(readStatus(s));
      })
      .then((h) => {
        handle = h;
        if (stopped) void h.remove();
      });
    return () => {
      stopped = true;
      void handle?.remove();
    };
  }
}
