// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { NativeTrackRecorder, readStatus, type TracksPlugin } from '../platform/android-tracks';
import { MemoryDocumentStore } from '../platform/documents';
import { RecorderRefusal, type FedFix, type RecorderChange, type TrackRecorder } from '../platform/tracks';
import { MemoryTrackRecorder } from './memory-recorder';
import { parseTrackLog, TRACK_LOG_HEADER, writeTrackLog } from './track-log';
import { LiveLog, readWholeLog, TRACK_COLLECTION, TrackLibrary } from './track-library';
import { trackStats } from './track-stats';
import { newTrack, parseTrack, serializeTrack, validateTrack, type Track } from './track';

const T0 = 1_796_500_000_000;
/** One meter north, in degrees. */
const M = 1 / 111_320;

function setup() {
  let now = T0;
  const recorder = new MemoryTrackRecorder(() => now);
  const fix = (seconds: number, meters: number, over: Partial<FedFix> = {}) => {
    now = T0 + seconds * 1000;
    recorder.feed({ timeMs: now, lat: 40.1 + meters * M, lng: -88.2, accuracyM: 4, speedMps: 1.2, ...over });
  };
  return { recorder, fix, setNow: (t: number) => void (now = t) };
}

describe('the recorder in memory', () => {
  it('records a run, a pause and a second run, as the native recorder writes them', async () => {
    const { recorder, fix, setNow } = setup();
    expect(await recorder.status()).toEqual({ state: 'idle', id: null, interrupted: false, problem: null });
    expect(await recorder.start('trk-1')).toMatchObject({ state: 'recording', id: 'trk-1' });
    fix(1, 0);
    fix(2, 1); // jitter
    fix(4, 5);
    setNow(T0 + 9000);
    expect(await recorder.pause()).toMatchObject({ state: 'paused', id: 'trk-1' });
    fix(20, 50); // nothing is recorded while paused
    setNow(T0 + 60_000);
    await recorder.resume();
    fix(61, 5.5); // the first fix of a run is kept, however near
    setNow(T0 + 70_000);
    expect(await recorder.stop()).toMatchObject({ state: 'idle', id: null });

    const { text } = await recorder.read('trk-1', 0);
    expect(text.split('\n')).toEqual([
      TRACK_LOG_HEADER,
      `S ${T0}`,
      `P ${T0 + 1000} 40.1000000 -88.2000000 4.0 - 1.20`,
      `P ${T0 + 4000} 40.1000449 -88.2000000 4.0 - 1.20`,
      `E ${T0 + 9000}`,
      `S ${T0 + 60_000}`,
      `P ${T0 + 61_000} 40.1000494 -88.2000000 4.0 - 1.20`,
      `E ${T0 + 70_000}`,
      '',
    ]);
    const stats = trackStats(parseTrackLog(text).runs);
    expect(stats.points).toBe(3);
    expect(stats.durationMs).toBe(9000 + 10_000);
    expect(stats.distanceM).toBeGreaterThan(4.9);
    expect(stats.distanceM).toBeLessThan(5.1);
  });

  it('leaves out fixes that are too rough, too old, or not a place', async () => {
    const { recorder, fix, setNow } = setup();
    setNow(T0 + 10_000);
    await recorder.start('a');
    fix(11, 0, { accuracyM: null });
    fix(11, 0, { accuracyM: 31 });
    fix(11, 0, { accuracyM: 0 });
    fix(11, 0, { lat: 95 });
    fix(11, 0, { lng: Number.NaN });
    recorder.feed({ timeMs: T0 + 5000, lat: 40.1, lng: -88.2, accuracyM: 4, speedMps: null });
    fix(12, 0, { accuracyM: 30, speedMps: null });
    recorder.feed({ timeMs: T0 + 12_000, lat: 40.2, lng: -88.2, accuracyM: 4, speedMps: null });
    fix(13, 12, { accuracyM: 30 }); // 12 m is under half of 30 m
    fix(14, 16, { accuracyM: 30 });
    const got = parseTrackLog((await recorder.read('a', 0)).text);
    expect(got.runs[0]!.points.map((p) => p.timeMs)).toEqual([T0 + 12_000, T0 + 14_000]);
    expect(got.runs[0]!.points[0]!.speedMps).toBeNull();
    expect(got.skipped).toBe(0);
  });

  it('refuses a second recording, a bad id, and changes to the track being recorded', async () => {
    const { recorder } = setup();
    await recorder.start('a');
    await expect(recorder.start('b')).rejects.toMatchObject({ code: 'busy' });
    await expect(recorder.delete('a')).rejects.toMatchObject({ code: 'busy' });
    await expect(recorder.write('a', `${TRACK_LOG_HEADER}\n`)).rejects.toMatchObject({ code: 'busy' });
    await recorder.stop();
    for (const bad of ['', '../x', 'a/b', 'a.log']) {
      await expect(recorder.start(bad)).rejects.toBeInstanceOf(RecorderRefusal);
      await expect(recorder.read(bad, 0)).rejects.toMatchObject({ code: 'bad-request' });
    }
    await expect(recorder.read('a', -1)).rejects.toMatchObject({ code: 'bad-request' });
    await expect(recorder.write('c', '<gpx/>')).rejects.toMatchObject({ code: 'bad-request' });
    expect(await recorder.status()).toMatchObject({ state: 'idle' });
  });

  it('adds a run to a track that already has a log', async () => {
    const { recorder, fix, setNow } = setup();
    await recorder.start('a');
    fix(1, 0);
    setNow(T0 + 2000);
    await recorder.stop();
    setNow(T0 + 100_000);
    await recorder.start('a');
    fix(101, 20);
    setNow(T0 + 102_000);
    await recorder.stop();
    const got = parseTrackLog((await recorder.read('a', 0)).text);
    expect(got.header).toBe(true);
    expect(got.runs.map((r) => r.points.length)).toEqual([1, 1]);
  });

  it('stores, lists and removes whole logs, and reads a missing one as empty', async () => {
    const { recorder } = setup();
    const log = writeTrackLog([{ startMs: T0, endMs: T0 + 1000, points: [{ timeMs: T0, lat: 40.1, lng: -88.2, accuracyM: null, altitudeM: null, speedMps: null }] }]);
    await recorder.write('imp-1', log);
    expect(await recorder.list()).toEqual(['imp-1']);
    expect(await recorder.read('imp-1', 0)).toEqual({ text: log, next: log.length, end: true });
    expect(await recorder.read('none', 0)).toEqual({ text: '', next: 0, end: true });
    await recorder.delete('imp-1');
    await recorder.delete('imp-1');
    expect(await recorder.list()).toEqual([]);
  });

  it('tells its listeners of states and of points, until they stop listening', async () => {
    const { recorder, fix } = setup();
    const heard: string[] = [];
    const off = recorder.onChange((c: RecorderChange) => heard.push(`${c.state}${c.points ? ' points' : ''}`));
    await recorder.start('a');
    fix(1, 0);
    fix(2, 0.5);
    await recorder.pause();
    await recorder.pause();
    await recorder.resume();
    await recorder.stop();
    off();
    await recorder.start('b');
    expect(heard).toEqual(['recording', 'recording points', 'paused', 'recording', 'idle']);
  });

  it('gives a long log in pieces of whole lines', async () => {
    const { recorder } = setup();
    const points = Array.from({ length: 12_000 }, (_, i) => ({ timeMs: T0 + i * 1000, lat: 40.1 + i * 5 * M, lng: -88.2, accuracyM: 4, altitudeM: null, speedMps: null }));
    const log = writeTrackLog([{ startMs: T0, endMs: T0 + 12_000_000, points }]);
    await recorder.write('long', log);
    let from = 0;
    let got = '';
    let pieces = 0;
    for (;;) {
      const c = await recorder.read('long', from);
      expect(c.text === '' || c.text.endsWith('\n')).toBe(true);
      got += c.text;
      from = c.next;
      pieces++;
      if (c.end) break;
    }
    expect(got).toBe(log);
    expect(pieces).toBeGreaterThan(1);
    expect((await readWholeLog(recorder, 'long')).runs[0]!.points).toHaveLength(12_000);
  });
});

describe('following a log as it grows', () => {
  it('reads only what was added since the last look', async () => {
    const { recorder, fix, setNow } = setup();
    await recorder.start('a');
    const live = new LiveLog(recorder, 'a');
    expect(await live.poll()).toBe(0);
    fix(1, 0);
    fix(3, 5);
    expect(await live.poll()).toBe(2);
    expect(await live.poll()).toBe(0);
    fix(5, 10);
    const [x, y] = await Promise.all([live.poll(), live.poll()]);
    expect([x, y]).toEqual([1, 1]);
    expect(live.state.open).toBe(true);
    setNow(T0 + 9000);
    await recorder.stop();
    await live.poll();
    expect(live.state.open).toBe(false);
    expect(live.state.runs[0]!.points).toHaveLength(3);
    expect(live.state).toEqual(await readWholeLog(recorder, 'a'));
  });
});

describe("the Android recorder's TypeScript side", () => {
  /** A stand-in for the native plugin: a memory recorder behind the plugin's shapes and rejections. */
  function fake() {
    const inner = setup();
    const listeners = new Set<(s: unknown) => void>();
    inner.recorder.onChange((c) => listeners.forEach((l) => l({ ...c, id: c.id ?? undefined, problem: undefined })));
    const wrap = async <T>(work: () => Promise<T>): Promise<T> => {
      try {
        return await work();
      } catch (e) {
        throw { message: (e as Error).message, code: (e as RecorderRefusal).code };
      }
    };
    const js = (s: { state: string; id: string | null; interrupted: boolean }) => ({ state: s.state, ...(s.id ? { id: s.id } : {}), interrupted: s.interrupted });
    const plugin: TracksPlugin = {
      status: () => wrap(async () => js(await inner.recorder.status())),
      start: ({ id }) => wrap(async () => js(await inner.recorder.start(id))),
      pause: () => wrap(async () => js(await inner.recorder.pause())),
      resume: () => wrap(async () => js(await inner.recorder.resume())),
      stop: () => wrap(async () => js(await inner.recorder.stop())),
      read: ({ id, from }) => wrap(() => inner.recorder.read(id, from)),
      write: ({ id, text }) => wrap(() => inner.recorder.write(id, text)),
      delete: ({ id }) => wrap(() => inner.recorder.delete(id)),
      list: () => wrap(async () => ({ ids: [...(await inner.recorder.list()), '../bad', 7] })),
      addListener: async (_event, listener) => {
        listeners.add(listener);
        return { remove: async () => void listeners.delete(listener) };
      },
    };
    return { ...inner, plugin, native: new NativeTrackRecorder(plugin), listeners };
  }

  it('keeps tracks and records in the background', () => {
    const { native } = fake();
    expect([native.keeps, native.background]).toEqual([true, true]);
    expect((native as TrackRecorder).feed).toBeUndefined();
  });

  it('passes a recording through and reads what was written', async () => {
    const { native, fix, setNow } = fake();
    expect(await native.status()).toEqual({ state: 'idle', id: null, interrupted: false, problem: null });
    expect(await native.start('a')).toEqual({ state: 'recording', id: 'a', interrupted: false, problem: null });
    fix(1, 0);
    fix(3, 5);
    setNow(T0 + 5000);
    expect((await native.pause()).state).toBe('paused');
    expect((await native.resume()).state).toBe('recording');
    expect((await native.stop()).state).toBe('idle');
    expect((await readWholeLog(native, 'a')).runs.map((r) => r.points.length)).toEqual([2, 0]);
    expect(await native.list()).toEqual(['a']);
    await native.delete('a');
    expect(await native.list()).toEqual([]);
  });

  it("turns the native side's rejection into a refusal with its code", async () => {
    const { native, plugin } = fake();
    await native.start('a');
    const e = await native.start('b').then(
      () => null,
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(RecorderRefusal);
    expect((e as RecorderRefusal).code).toBe('busy');
    plugin.start = async () => {
      throw { message: 'Location is switched off on this phone.', code: 'location-off' };
    };
    await expect(native.start('c')).rejects.toMatchObject({ code: 'location-off', message: 'Location is switched off on this phone.' });
    plugin.pause = async () => {
      throw { message: 'something new', code: 'a-code-from-the-future' };
    };
    await expect(native.pause()).rejects.toMatchObject({ code: 'storage' });
  });

  it('checks the id before the native side is asked', async () => {
    const { native, plugin } = fake();
    let asked = 0;
    plugin.start = async () => (asked++, {});
    plugin.read = async () => (asked++, {});
    await expect(native.start('../x')).rejects.toMatchObject({ code: 'bad-request' });
    await expect(native.read('a/b', 0)).rejects.toMatchObject({ code: 'bad-request' });
    await expect(native.read('a', 1.5)).rejects.toMatchObject({ code: 'bad-request' });
    expect(asked).toBe(0);
  });

  it('reads an unexpected status as the safe one', () => {
    expect(readStatus(null)).toEqual({ state: 'idle', id: null, interrupted: false, problem: null, points: false });
    expect(readStatus({ state: 'recording' })).toMatchObject({ state: 'idle', id: null });
    expect(readStatus({ state: 'flying', id: 'a' })).toMatchObject({ state: 'idle', id: null });
    expect(readStatus({ state: 'paused', id: 'a', interrupted: true, problem: 'storage', points: true })).toEqual({ state: 'paused', id: 'a', interrupted: true, problem: 'storage', points: true });
    expect(readStatus({ state: 'paused', id: '../a', problem: 'gremlins' })).toMatchObject({ state: 'idle', id: null, problem: null });
  });

  it('never loops on a read that neither moves on nor ends', async () => {
    const { native, plugin } = fake();
    plugin.read = async () => ({ text: '', next: 0, end: false });
    expect(await native.read('a', 0)).toEqual({ text: '', next: 0, end: true });
    plugin.read = async () => ({ text: 'x\n', next: -5 });
    expect(await native.read('a', 10)).toEqual({ text: 'x\n', next: 10, end: false });
    expect((await readWholeLog(native, 'a')).runs).toEqual([]);
  });

  it('passes changes on until the listener is removed', async () => {
    const { native, fix, listeners } = fake();
    const heard: string[] = [];
    const off = native.onChange((c) => heard.push(`${c.state}${c.points ? ' points' : ''}`));
    await Promise.resolve();
    await native.start('a');
    fix(1, 0);
    off();
    await native.stop();
    expect(heard).toEqual(['recording', 'recording points']);
    await Promise.resolve();
    expect(listeners.size).toBe(0);
  });
});

describe("a track's record", () => {
  const sample = (over: Partial<Track> = {}): Track => ({ ...newTrack('trk-1', 'recorded', new Date(T0)), ...over });

  it('goes to JSON and back unchanged, with and without figures', () => {
    const stats = { distanceM: 812.4, durationMs: 600_000, points: 240, startMs: T0, endMs: T0 + 700_000, bounds: [-88.21, 40.1, -88.2, 40.11] as [number, number, number, number] };
    for (const t of [sample(), sample({ name: 'West fence line', notes: 'Walked north.\nPaused at the creek.', color: 'orange', stats }), sample({ origin: 'import', stats: { ...stats, durationMs: null, startMs: null, endMs: null, bounds: null } })]) {
      expect(parseTrack(serializeTrack(t))).toEqual({ ok: true, track: t });
    }
  });

  it('refuses what is not a track record', () => {
    expect(parseTrack('{')).toEqual({ ok: false, errors: ['not JSON'] });
    expect(validateTrack({ ...sample(), format: 'mapapp-waypoint' })).toEqual(['track.format: not mapapp-track']);
    expect(validateTrack({ ...sample(), version: 2 })).toEqual(['track.version: 2 is not version 1']);
    expect(validateTrack({ ...sample(), state: 'recording' })).toContain('track.state: unknown field');
    expect(validateTrack(sample({ color: 'teal' as never })).join()).toMatch(/track\.color/);
    expect(validateTrack(sample({ origin: 'magic' as never })).join()).toMatch(/track\.origin/);
    expect(validateTrack(sample({ name: 'a\nb' })).join()).toMatch(/track\.name/);
    expect(validateTrack(sample({ stats: { distanceM: -1, durationMs: 0, points: 1.5, startMs: null, endMs: null, bounds: [1, 2, 3] as never } })).join()).toMatch(/distanceM.*points.*bounds/);
    expect(validateTrack(sample({ stats: { distanceM: 1, durationMs: 0, points: 1, startMs: null, endMs: null, bounds: [-88, 41, -89, 40] } })).join()).toMatch(/bounds/);
  });
});

describe('the track library', () => {
  it('lists newest first and gives a log with no record a record', async () => {
    const { recorder, fix } = setup();
    const store = new MemoryDocumentStore();
    const lib = new TrackLibrary(store, recorder, () => new Date(T0 + 500_000));
    await lib.save({ ...newTrack('old', 'recorded', new Date(T0 - 86_400_000)), name: 'Yesterday' });
    await lib.save(newTrack('new', 'import', new Date(T0)));
    await recorder.start('orphan');
    fix(1, 0);
    await recorder.stop();
    const got = await lib.load();
    expect(got.map((e) => e.id)).toEqual(['orphan', 'new', 'old']);
    expect(got[0]).toMatchObject({ ok: true, track: { origin: 'recorded', name: '', createdAt: new Date(T0 + 500_000).toISOString() } });
    // The record was stored, so the next load finds it and makes no second one.
    expect(await store.get(TRACK_COLLECTION, 'orphan')).not.toBeNull();
    expect((await lib.load()).map((e) => e.id)).toEqual(['orphan', 'new', 'old']);
  });

  it('removes the log and the record, and refuses the track being recorded', async () => {
    const { recorder } = setup();
    const store = new MemoryDocumentStore();
    const lib = new TrackLibrary(store, recorder);
    await lib.save(newTrack('a', 'recorded', new Date(T0)));
    await recorder.start('a');
    await expect(lib.remove('a')).rejects.toMatchObject({ code: 'busy' });
    expect(await store.get(TRACK_COLLECTION, 'a')).not.toBeNull();
    await recorder.stop();
    await lib.remove('a');
    expect(await store.get(TRACK_COLLECTION, 'a')).toBeNull();
    expect(await recorder.list()).toEqual([]);
  });

  it('lists a record it cannot read last, and keeps the view settings', async () => {
    const { recorder } = setup();
    const store = new MemoryDocumentStore();
    const lib = new TrackLibrary(store, recorder);
    await store.put(TRACK_COLLECTION, 'bad', '{"format":"other"}');
    await lib.save(newTrack('good', 'recorded', new Date(T0)));
    expect((await lib.load()).map((e) => [e.id, e.ok])).toEqual([
      ['good', true],
      ['bad', false],
    ]);
    expect(await lib.loadView()).toEqual({ hidden: [] });
    await lib.saveView({ hidden: ['good'] });
    expect(await lib.loadView()).toEqual({ hidden: ['good'] });
    expect(lib.keeps).toBe(false);
  });

  it('keeps the Layers switch for all tracks in its own document, on until turned off', async () => {
    const { recorder } = setup();
    const store = new MemoryDocumentStore();
    const lib = new TrackLibrary(store, recorder);
    expect(await lib.loadShown()).toBe(true);
    await lib.saveShown(false);
    expect(await lib.loadShown()).toBe(false);
    // The view document is untouched by it.
    expect(await lib.loadView()).toEqual({ hidden: [] });
    await store.put('track-view', 'layer', '{"shown":"no"}');
    expect(await lib.loadShown()).toBe(true);
  });
});
