// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// A track recorder that lives in the page's memory (platform/tracks.ts): for
// a desktop browser during development, and for tests. The page feeds it
// the fixes it gets. It keeps the same fixes and writes the same lines as
// the native recorder (android/.../tracks/TrackRecorder.java), so the
// screens see what they will see on the phone. It records only while the
// page is awake, and forgets everything when the page closes.

import { groundDistanceM } from '../geo/ground';
import { checkTrackId, RecorderRefusal, type FedFix, type LogChunk, type RecorderChange, type RecorderStatus, type TrackRecorder } from '../platform/tracks';
import { pointLine, TRACK_LOG_HEADER } from './track-log';

/** The same limits as TrackRecorder.java. */
export const MAX_ACCURACY_M = 30;
export const MIN_STEP_M = 3;

/** The most text one read gives, as on Android. */
const MAX_READ = 256 * 1024;

export class MemoryTrackRecorder implements TrackRecorder {
  readonly keeps = false;
  readonly background = false;

  private readonly logs = new Map<string, string>();
  private readonly listeners = new Set<(c: RecorderChange) => void>();
  private state: RecorderStatus['state'] = 'idle';
  private id: string | null = null;
  private runStartMs = 0;
  private last: { lat: number; lng: number; timeMs: number } | null = null;

  constructor(private readonly now: () => number = () => Date.now()) {}

  private snapshot(): RecorderStatus {
    return { state: this.state, id: this.id, interrupted: false, problem: null };
  }

  private tell(points: boolean): void {
    const change = { ...this.snapshot(), points };
    for (const l of [...this.listeners]) l(change);
  }

  private append(id: string, text: string): void {
    this.logs.set(id, (this.logs.get(id) ?? '') + text);
  }

  private openRun(id: string): void {
    const t = this.now();
    if (!this.logs.get(id)) this.logs.set(id, `${TRACK_LOG_HEADER}\n`);
    this.append(id, `S ${t}\n`);
    this.runStartMs = t;
    this.last = null;
  }

  private closeRun(): void {
    if (this.id === null) return;
    this.append(this.id, `E ${Math.max(this.now(), this.last?.timeMs ?? this.runStartMs)}\n`);
  }

  async status(): Promise<RecorderStatus> {
    return this.snapshot();
  }

  async start(id: string): Promise<RecorderStatus> {
    checkTrackId(id);
    if (this.state !== 'idle') throw new RecorderRefusal('busy', 'A track is already being recorded.');
    this.openRun(id);
    this.id = id;
    this.state = 'recording';
    this.tell(false);
    return this.snapshot();
  }

  async pause(): Promise<RecorderStatus> {
    if (this.state === 'recording') {
      this.closeRun();
      this.state = 'paused';
      this.tell(false);
    }
    return this.snapshot();
  }

  async resume(): Promise<RecorderStatus> {
    if (this.state === 'paused' && this.id !== null) {
      this.openRun(this.id);
      this.state = 'recording';
      this.tell(false);
    }
    return this.snapshot();
  }

  async stop(): Promise<RecorderStatus> {
    if (this.state !== 'idle') {
      if (this.state === 'recording') this.closeRun();
      this.state = 'idle';
      this.id = null;
      this.tell(false);
    }
    return this.snapshot();
  }

  feed(fix: FedFix): void {
    if (this.state !== 'recording' || this.id === null) return;
    const acc = fix.accuracyM;
    if (acc === null || !(acc > 0) || acc > MAX_ACCURACY_M) return;
    if (!(fix.lat >= -90 && fix.lat <= 90 && fix.lng >= -180 && fix.lng <= 180)) return;
    if (fix.timeMs < this.runStartMs) return;
    if (this.last) {
      if (fix.timeMs <= this.last.timeMs) return;
      if (groundDistanceM([this.last.lng, this.last.lat], [fix.lng, fix.lat]) < Math.max(MIN_STEP_M, acc * 0.5)) return;
    }
    this.append(this.id, pointLine({ timeMs: fix.timeMs, lat: fix.lat, lng: fix.lng, accuracyM: acc, altitudeM: null, speedMps: fix.speedMps !== null && fix.speedMps >= 0 ? fix.speedMps : null }) + '\n');
    this.last = { lat: fix.lat, lng: fix.lng, timeMs: fix.timeMs };
    this.tell(true);
  }

  async read(id: string, from: number): Promise<LogChunk> {
    checkTrackId(id);
    if (!Number.isInteger(from) || from < 0) throw new RecorderRefusal('bad-request', 'not a place in the log');
    const log = this.logs.get(id) ?? '';
    if (from >= log.length) return { text: '', next: log.length, end: true };
    const piece = log.slice(from, from + MAX_READ);
    const cut = piece.lastIndexOf('\n') + 1;
    if (cut === 0) return piece.length < MAX_READ ? { text: '', next: from, end: true } : { text: '', next: from + piece.length, end: false };
    return { text: piece.slice(0, cut), next: from + cut, end: from + cut >= log.length };
  }

  async write(id: string, text: string): Promise<void> {
    checkTrackId(id);
    if (id === this.id) throw new RecorderRefusal('busy', 'That track is being recorded.');
    if (typeof text !== 'string' || !text.startsWith(`${TRACK_LOG_HEADER}\n`)) throw new RecorderRefusal('bad-request', 'not a track log');
    this.logs.set(id, text);
  }

  async delete(id: string): Promise<void> {
    checkTrackId(id);
    if (id === this.id) throw new RecorderRefusal('busy', 'That track is being recorded.');
    this.logs.delete(id);
  }

  async list(): Promise<string[]> {
    return [...this.logs.keys()];
  }

  onChange(listener: (change: RecorderChange) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
