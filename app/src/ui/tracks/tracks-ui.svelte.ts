// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the Tracks panel, the recording bar on the map and the map screen
// share (D46). It lives as long as the app, so a fold or unfold, or another
// panel opened over the list, keeps what the user typed and where recording
// had got to.
//
// The recorder (platform/tracks.ts) records; this never writes a point. It
// follows the log of the track being recorded through LiveLog, and reads a
// finished track's log once and keeps its runs in memory for the map.
//
// RECORDING, IN ORDER (D46)
// - Start: the track's record is saved first, then the recorder is started.
//   If the recorder refuses, the record is removed again, so no empty track
//   is left in the list. "busy" means a track is already being recorded:
//   that one is shown.
// - Stop: the whole log is read, the figures are worked out and saved in the
//   record, and the track's form opens so the user can name it.
// - At start-up: the recorder is asked whether a track is active. If one is,
//   the bar shows and its log is followed. A recording cut off when Android
//   ended the app comes back paused and marked as cut off; the bar offers Go
//   on and Stop.

import { GPX_MIME, writeGpx } from '../../interchange/gpx';
import type { InterchangeTrack } from '../../interchange/items';
import { newDocumentId, type DocumentStore } from '../../platform/documents';
import { exportFileName, type FileSaver } from '../../platform/files-out';
import { RecorderRefusal, type FedFix, type RecorderChange, type RecorderProblem, type RecorderStatus, type TrackRecorder } from '../../platform/tracks';
import { combineTracks, trackFeatures, type TrackData, type TrackFeature } from '../../tracks/track-features';
import { planTrackImport, pointCount, type TrackImportPlan, type TrackSummary } from '../../tracks/track-import';
import { LiveLog, TrackLibrary, readWholeLog, type TrackEntry, type TrackView } from '../../tracks/track-library';
import { writeTrackLog, type LoggedRun } from '../../tracks/track-log';
import { runsToSegments, runTimes, segmentsToRuns, trackStats, type TrackStats } from '../../tracks/track-stats';
import { trackDisplayName } from '../../tracks/track-text';
import { newTrack, validateTrack, type Track } from '../../tracks/track';
import { MAX_NAME, MAX_NOTES, tidyText, type WaypointColor } from '../../waypoints/waypoint';
import { EXPORT_CANCELLED_TEXT } from '../waypoints/waypoint-words';
import { trackBackStep, type TrackScreen } from './track-flow';
import { START_FAILED_TEXT, refusedText, savedFileText } from './track-words';

/** The form for a track's name, notes and color. */
export interface TrackForm {
  name: string;
  notes: string;
  color: WaypointColor;
}

/** A problem with what the user can do about it. */
export interface TrackProblem {
  text: string;
  /** The recorder needs the phone's precise location: offer to turn position on, as the rest of the app does. */
  needsPosition: boolean;
  /** The phone's Location switch is off: offer its settings too. */
  locationOff: boolean;
}

const IDLE: RecorderStatus = { state: 'idle', id: null, interrupted: false, problem: null };

function problemFrom(code: RecorderProblem, starting: boolean): TrackProblem {
  return { text: refusedText(code, starting), needsPosition: code === 'denied' || code === 'location-off', locationOff: code === 'location-off' };
}

export class TracksUi {
  private readonly library: TrackLibrary;
  /** True when tracks outlast the app closing. */
  readonly keeps: boolean;
  /** True when recording goes on with the screen off. */
  readonly background: boolean;

  entries = $state.raw<TrackEntry[]>([]);
  loaded = $state(false);
  view = $state.raw<TrackView>({ hidden: [] });
  /** The Layers switch: every track drawn on the map or none. */
  shown = $state(true);
  storeProblem = $state('');

  /** What the recorder last said. */
  status = $state.raw<RecorderStatus>(IDLE);
  /** A refusal or failure from the last thing asked of the recorder, until the next success. */
  problem = $state.raw<TrackProblem | null>(null);
  busy = $state(false);
  /** The bar on the map is asking "Stop recording?". */
  confirmStop = $state(false);

  /** The log of the active track, followed as it grows; `liveVersion` changes each time points come. */
  private live: LiveLog | null = null;
  liveVersion = $state(0);
  /** Runs of finished tracks, read once; `runsVersion` changes each time one is read or dropped. */
  private readonly runs = new Map<string, LoggedRun[]>();
  private readonly reading = new Map<string, Promise<LoggedRun[] | null>>();
  runsVersion = $state(0);
  /** The page's clock, ticking once a second while a track is recorded, for the running clock. */
  now = $state(Date.now());
  private ticker: ReturnType<typeof setInterval> | null = null;
  private stopping = false;

  // The panel.
  open = $state(false);
  screen = $state<TrackScreen>('list');
  viewing = $state<string | null>(null);
  confirmDelete = $state<string | null>(null);
  flash = $state('');
  form = $state<TrackForm>({ name: '', notes: '', color: 'blue' });
  private formStart = '';
  /** "Leave without saving?" is on screen: after back ('discard') or the close button ('discard-close'). */
  asking = $state<'discard' | 'discard-close' | null>(null);
  saving = $state(false);
  saveProblem = $state('');
  /** A line about the last file saved from a track's panel. */
  fileNote = $state.raw<{ text: string; saved: boolean } | null>(null);
  fileProblem = $state('');
  focused = $state(false);
  keyboardUp = $state(false);
  closeKeyboard: (() => void) | null = null;

  /** Called when the panel opens, so the map screen shows it in the panel frame. */
  onOpen: (() => void) | null = null;
  /** Called when a track should be brought into view on the map. */
  onShow: ((bounds: [number, number, number, number]) => void) | null = null;
  /** Called when recording starts where the page must feed the recorder and the position is off. */
  onNeedFixes: (() => void) | null = null;
  /** Called when the user picks a file in the Tracks list: the waypoint tool reads it and shows the review. */
  onReadFile: ((file: File) => void) | null = null;

  constructor(
    store: DocumentStore,
    readonly recorder: TrackRecorder,
    readonly fileSaver: FileSaver | null,
  ) {
    this.library = new TrackLibrary(store, recorder);
    this.keeps = this.library.keeps;
    this.background = recorder.background;
  }

  /** Where the page must hand the recorder its fixes (a desktop browser). */
  get feeds(): boolean {
    return typeof this.recorder.feed === 'function';
  }

  feed(fix: FedFix): void {
    this.recorder.feed?.(fix);
  }

  // ------------------------------------------------------------ start-up

  /** Reads the list, asks the recorder what it is doing, and starts listening to it. Returns how to stop listening. */
  async start(): Promise<() => void> {
    const off = this.recorder.onChange((c) => void this.heard(c));
    const wake = () => {
      if (document.visibilityState === 'visible') void this.refresh();
    };
    document.addEventListener('visibilitychange', wake);
    try {
      const [view, shown] = await Promise.all([this.library.loadView(), this.library.loadShown()]);
      this.view = view;
      this.shown = shown;
    } catch (e) {
      console.warn('the track view settings could not be read:', e);
    }
    await this.reload();
    await this.refresh();
    this.loaded = true;
    return () => {
      off();
      document.removeEventListener('visibilitychange', wake);
      this.stopTicker();
    };
  }

  /** Asks the recorder for its state again (at start-up and when the app comes back to the screen). */
  async refresh(): Promise<void> {
    const before = this.status.id;
    try {
      this.take(await this.recorder.status());
    } catch (e) {
      console.warn('the recorder could not be asked for its state:', e);
      return;
    }
    if (this.status.id) {
      if (!this.entry(this.status.id)) await this.reload();
      await this.follow(this.status.id);
    }
    // Stopped while the page was asleep and heard nothing (Stop in the notification with the screen off):
    // the track is finished now, as it would have been had the page heard it.
    if (before && before !== this.status.id && !this.stopping) await this.finish(before, false);
  }

  private take(s: RecorderStatus): void {
    this.status = { state: s.state, id: s.id, interrupted: s.interrupted, problem: s.problem };
    if (s.state === 'recording') this.startTicker();
    else this.stopTicker();
    if (s.state === 'idle') this.confirmStop = false;
  }

  private startTicker(): void {
    this.now = Date.now();
    this.ticker ??= setInterval(() => (this.now = Date.now()), 1000);
  }

  private stopTicker(): void {
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
    this.now = Date.now();
  }

  /** A change the recorder told of: a state, or that points were added. */
  private async heard(c: RecorderChange): Promise<void> {
    const before = this.status.id;
    this.take(c);
    if (c.id) {
      await this.follow(c.id);
      return;
    }
    // Stopped from outside the app (the notification): the track is finished, but no screen is opened over what the user is doing.
    if (before && !this.stopping) await this.finish(before, false);
  }

  /** Follows the active track's log: reads what was added since the last look. */
  private async follow(id: string): Promise<void> {
    if (!this.live || this.live.id !== id) {
      this.live = new LiveLog(this.recorder, id);
      this.runs.delete(id);
    }
    try {
      await this.live.poll();
      this.liveVersion++;
    } catch (e) {
      console.warn('the track being recorded could not be read:', e);
    }
  }

  // ------------------------------------------------------------ the list

  private async reload(): Promise<boolean> {
    try {
      this.entries = await this.library.load();
      this.storeProblem = '';
      for (const e of this.entries) if (!e.ok) console.warn(`track ${e.id} cannot be read:`, e.errors);
      return true;
    } catch (e) {
      console.warn('the saved tracks could not be read:', e);
      this.storeProblem = 'The saved tracks could not be read. Close the app and open it again to try once more.';
      return false;
    }
  }

  entry(id: string | null): Track | null {
    const e = this.entries.find((x) => x.id === id);
    return e?.ok ? e.track : null;
  }

  get tracks(): Track[] {
    return this.entries.flatMap((e) => (e.ok ? [e.track] : []));
  }

  /** The track being recorded or paused, or null. */
  get activeId(): string | null {
    return this.status.state === 'idle' ? null : this.status.id;
  }

  isActive(id: string): boolean {
    return id === this.activeId;
  }

  /** The runs of a track as far as they are known: the live log for the active track, the cache for a finished one. */
  runsOf(id: string): LoggedRun[] | null {
    if (this.live && this.live.id === id) {
      void this.liveVersion;
      return this.live.state.runs;
    }
    void this.runsVersion;
    return this.runs.get(id) ?? null;
  }

  /** Reads a finished track's log once and keeps its runs. */
  loadRuns(id: string): Promise<LoggedRun[] | null> {
    const have = this.runs.get(id);
    if (have) return Promise.resolve(have);
    if (this.live?.id === id) return Promise.resolve(this.live.state.runs);
    let p = this.reading.get(id);
    if (!p) {
      p = readWholeLog(this.recorder, id)
        .then((state) => {
          this.runs.set(id, state.runs);
          this.runsVersion++;
          return state.runs;
        })
        .catch((e) => {
          console.warn(`track ${id} could not be read:`, e);
          return null;
        })
        .finally(() => this.reading.delete(id));
      this.reading.set(id, p);
    }
    return p;
  }

  /** The figures of a track: worked out live for the active one, the saved ones for a finished one, or from its runs once read. */
  statsOf(id: string): TrackStats | null {
    if (this.isActive(id)) {
      const runs = this.runsOf(id);
      return runs ? trackStats(runs, this.status.state === 'recording' ? this.now : undefined) : null;
    }
    const t = this.entry(id);
    if (t?.stats) return t.stats;
    const runs = this.runsOf(id);
    return runs ? trackStats(runs) : null;
  }

  isHidden(id: string): boolean {
    return this.view.hidden.includes(id);
  }

  /**
   * The tracks for the map: every one shown, the active one dashed, the one
   * whose panel is open with a glow. A track the user hid is not drawn, its
   * own panel open or not; with all tracks switched off in Layers, the one
   * whose panel is open still shows, so the panel is never about nothing.
   */
  mapData(): TrackData {
    const parts: TrackFeature[][] = [];
    const selected = this.open && (this.screen === 'view' || this.screen === 'edit') ? this.viewing : null;
    for (const t of this.tracks) {
      const isSelected = t.id === selected;
      if (this.isHidden(t.id) || (!isSelected && !this.shown)) continue;
      const runs = this.runsOf(t.id);
      if (!runs) {
        void this.loadRuns(t.id);
        continue;
      }
      const color = isSelected && this.screen === 'edit' ? this.form.color : t.color;
      const f = trackFeatures(t.id, runs, color, this.isActive(t.id));
      parts.push(isSelected ? f.map((g) => ({ ...g, properties: { ...g.properties, selected: true } }) as TrackFeature) : f);
    }
    return combineTracks(parts);
  }

  private async saveView(v: TrackView): Promise<void> {
    this.view = v;
    try {
      await this.library.saveView(v);
    } catch (e) {
      console.warn('the track view settings could not be saved:', e);
    }
  }

  /** The Layers switch. */
  setShown(shown: boolean): void {
    if (shown === this.shown) return;
    this.shown = shown;
    this.library.saveShown(shown).catch((e) => console.warn('the Tracks switch could not be saved:', e));
  }

  /** Hides or shows one track on the map. */
  setHidden(id: string, hidden: boolean): void {
    const rest = this.view.hidden.filter((x) => x !== id);
    void this.saveView({ ...this.view, hidden: hidden ? [...rest, id] : rest });
    if (!hidden && !this.shown) this.setShown(true);
  }

  // ------------------------------------------------------------ recording

  /** Starts recording a new track: its record is saved first, then the recorder is started (D46). */
  async startRecording(): Promise<void> {
    if (this.busy || this.activeId) return;
    this.busy = true;
    this.problem = null;
    this.flash = '';
    const id = newDocumentId();
    const t = newTrack(id, 'recorded', new Date());
    try {
      try {
        await this.library.save(t);
      } catch (e) {
        console.warn('the track could not be saved:', e);
        this.problem = { text: START_FAILED_TEXT, needsPosition: false, locationOff: false };
        return;
      }
      if (this.feeds) this.onNeedFixes?.();
      try {
        this.take(await this.recorder.start(id));
      } catch (e) {
        // No recording: the record just saved goes again, so no empty track is listed.
        await this.library.remove(id).catch((x) => console.warn('the unused track record could not be removed:', x));
        await this.refused(e, true);
        return;
      }
      await this.reload();
      await this.follow(id);
    } finally {
      this.busy = false;
    }
  }

  /** What the recorder refused, in words; "busy" shows the track already being recorded. */
  private async refused(e: unknown, starting: boolean): Promise<void> {
    if (e instanceof RecorderRefusal && e.code === 'busy') {
      await this.reload();
      await this.refresh();
      if (this.activeId) this.openTrack(this.activeId);
      this.flash = 'A track is already being recorded. Here it is.';
      return;
    }
    if (e instanceof RecorderRefusal && (e.code === 'denied' || e.code === 'location-off' || e.code === 'storage' || e.code === 'not-allowed')) {
      this.problem = problemFrom(e.code, starting);
      return;
    }
    console.warn('the recorder refused:', e);
    this.problem = { text: 'Recording could not start. Try again.', needsPosition: false, locationOff: false };
  }

  async pause(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      this.take(await this.recorder.pause());
      this.problem = null;
      if (this.status.id) await this.follow(this.status.id);
    } catch (e) {
      console.warn('the recording could not be paused:', e);
      this.problem = { text: 'The recording could not be paused. Try again.', needsPosition: false, locationOff: false };
    } finally {
      this.busy = false;
    }
  }

  /** Go on: a new run of the paused track. */
  async resume(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.problem = null;
    try {
      if (this.feeds) this.onNeedFixes?.();
      this.take(await this.recorder.resume());
      if (this.status.id) await this.follow(this.status.id);
    } catch (e) {
      await this.refused(e, false);
    } finally {
      this.busy = false;
    }
  }

  /** Stop, after the bar asked: the figures are saved and the track's form opens so it can be named. */
  async stop(): Promise<void> {
    const id = this.activeId;
    if (this.busy || !id) return;
    this.busy = true;
    this.confirmStop = false;
    this.stopping = true;
    try {
      this.take(await this.recorder.stop());
      this.problem = null;
    } catch (e) {
      console.warn('the recording could not be stopped:', e);
      this.problem = { text: 'The recording could not be stopped. Try again.', needsPosition: false, locationOff: false };
      return;
    } finally {
      this.stopping = false;
      this.busy = false;
    }
    await this.finish(id, true);
  }

  /** A track just stopped: the whole log is read, its figures saved in its record, and (when the user stopped it here) its form opened. */
  private async finish(id: string, openForm: boolean): Promise<void> {
    let runs: LoggedRun[] | null = null;
    try {
      runs = (await readWholeLog(this.recorder, id)).runs;
    } catch (e) {
      console.warn('the finished track could not be read:', e);
    }
    if (this.live?.id === id) this.live = null;
    if (runs) {
      this.runs.set(id, runs);
      this.runsVersion++;
    }
    this.liveVersion++;
    if (!this.entry(id)) await this.reload();
    const t = this.entry(id);
    if (t && runs) {
      const saved: Track = { ...t, stats: trackStats(runs), updatedAt: new Date().toISOString() };
      try {
        await this.library.save(saved);
      } catch (e) {
        console.warn('the track figures could not be saved:', e);
      }
      await this.reload();
      if (!this.entry(id)) this.entries = [{ id, ok: true, track: saved }, ...this.entries.filter((e) => e.id !== id)];
    }
    if (openForm && this.entry(id)) {
      this.openTrack(id);
      this.edit();
      this.flash = 'Recording stopped. The track is saved. Give it a name if you like.';
    }
  }

  // ------------------------------------------------------------ the panel

  openTool(): void {
    this.open = true;
    this.screen = 'list';
    this.flash = '';
    this.fileNote = null;
    this.fileProblem = '';
    this.confirmDelete = null;
    this.onOpen?.();
  }

  /** Opens a track's panel, as for a tap on its line. Its runs are read for the map and the figures. */
  openTrack(id: string): void {
    this.open = true;
    this.viewing = id;
    this.confirmDelete = null;
    this.flash = '';
    this.fileNote = null;
    this.fileProblem = '';
    this.asking = null;
    this.screen = 'view';
    void this.loadRuns(id);
    this.onOpen?.();
  }

  closeTool(): void {
    this.open = false;
    this.screen = 'list';
    this.asking = null;
    this.confirmDelete = null;
    this.flash = '';
  }

  /** The panel's close button: asks first if the form holds changes. True when it closed. */
  requestClose(): boolean {
    if (this.screen === 'edit' && this.dirty) {
      this.asking = 'discard-close';
      return false;
    }
    this.closeTool();
    return true;
  }

  private formKey(): string {
    return JSON.stringify([this.form.name, this.form.notes, this.form.color]);
  }

  get dirty(): boolean {
    return this.screen === 'edit' && this.formKey() !== this.formStart;
  }

  /** Opens the form for the track whose panel is open. */
  edit(): void {
    const t = this.entry(this.viewing);
    if (!t) return;
    this.form = { name: t.name, notes: t.notes, color: t.color };
    this.formStart = this.formKey();
    this.saveProblem = '';
    this.asking = null;
    this.screen = 'edit';
  }

  /** Cancel in the form, or "Leave it" to the question: back to the track's panel, or closed when the close button asked. */
  discard(): void {
    const close = this.asking === 'discard-close';
    this.asking = null;
    this.saveProblem = '';
    this.flash = '';
    this.screen = 'view';
    if (close) this.closeTool();
  }

  async saveForm(): Promise<void> {
    const t = this.entry(this.viewing);
    if (!t || this.saving) return;
    const next: Track = { ...t, name: tidyText(this.form.name, MAX_NAME, false), notes: tidyText(this.form.notes, MAX_NOTES, true), color: this.form.color, updatedAt: new Date().toISOString() };
    const errors = validateTrack(next);
    if (errors.length) {
      console.warn('the track would not read back:', errors);
      this.saveProblem = 'This track holds something that cannot be saved. Check the name and the notes.';
      return;
    }
    this.saving = true;
    this.saveProblem = '';
    try {
      await this.library.save(next);
    } catch (e) {
      console.warn('the track could not be saved:', e);
      this.saveProblem = 'The track could not be saved on this phone. Your changes are still here. Try Save again.';
      return;
    } finally {
      this.saving = false;
    }
    await this.reload();
    if (!this.entry(next.id)) this.entries = this.entries.map((e) => (e.id === next.id ? { id: next.id, ok: true, track: next } : e));
    this.screen = 'view';
    this.flash = 'Saved.';
  }

  /** Brings a track into view on the map. */
  async showOnMap(id: string): Promise<void> {
    await this.loadRuns(id);
    const b = this.statsOf(id)?.bounds;
    if (b) this.onShow?.(b);
  }

  async remove(id: string): Promise<void> {
    this.confirmDelete = null;
    if (this.isActive(id)) return;
    try {
      await this.library.remove(id);
    } catch (e) {
      console.warn('the track could not be deleted:', e);
      this.storeProblem = 'The track could not be deleted. Try again.';
      return;
    }
    this.runs.delete(id);
    this.runsVersion++;
    if (this.isHidden(id)) void this.saveView({ ...this.view, hidden: this.view.hidden.filter((x) => x !== id) });
    if (!(await this.reload())) this.entries = this.entries.filter((e) => e.id !== id);
    if (this.viewing === id) {
      this.viewing = null;
      this.screen = 'list';
    }
    this.flash = 'Deleted.';
  }

  /** The back press while the panel is open. */
  back(): void {
    const step = trackBackStep({ screen: this.screen, keyboardUp: this.keyboardUp, asking: this.asking !== null || this.confirmDelete !== null, dirty: this.dirty });
    switch (step.kind) {
      case 'keyboard':
        this.closeKeyboard?.();
        return;
      case 'dismiss':
        this.asking = null;
        this.confirmDelete = null;
        return;
      case 'ask-discard':
        this.asking = 'discard';
        return;
      case 'screen':
        this.saveProblem = '';
        this.screen = step.screen === 'view' && !this.entry(this.viewing) ? 'list' : step.screen;
        return;
      case 'close':
        this.closeTool();
        return;
    }
  }

  // ------------------------------------------------------------ files

  /** A track as a file holds it. */
  private interchange(t: Track, runs: readonly LoggedRun[]): InterchangeTrack {
    return { id: t.id, name: t.name || trackDisplayName(t), notes: t.notes, segments: runsToSegments(runs), own: { name: t.name, color: t.color, runs: runTimes(runs), origin: t.origin, createdAt: t.createdAt } };
  }

  /** Saves one track as a GPX file the user places. */
  async exportTrack(id: string): Promise<void> {
    const t = this.entry(id);
    if (!t || !this.fileSaver) return;
    const runs = await this.loadRuns(id);
    if (!runs) {
      this.fileProblem = 'The track’s points could not be read, so no file was made.';
      return;
    }
    const now = new Date();
    const name = exportFileName('track', now, 'gpx');
    this.fileProblem = '';
    this.fileNote = null;
    try {
      const got = await this.fileSaver.saveText({ name, mime: GPX_MIME, text: writeGpx([], [this.interchange(t, runs)], now) });
      this.fileNote = got === 'saved' ? { text: savedFileText(0, 1, name), saved: true } : { text: EXPORT_CANCELLED_TEXT, saved: false };
    } catch (e) {
      console.warn('the track file could not be saved:', e);
      this.fileProblem = 'The file could not be saved. The track is unchanged. Try again, or pick another place for the file.';
    }
  }

  /** The finished tracks that go into a file of waypoints and tracks: every one but the active one. */
  get exportCount(): number {
    return this.tracks.filter((t) => !this.isActive(t.id) && (t.stats?.points ?? 1) > 0).length;
  }

  /** The finished tracks, read, as a file holds them; tracks with no points are left out. */
  async exportable(): Promise<InterchangeTrack[]> {
    const out: InterchangeTrack[] = [];
    for (const t of this.tracks) {
      if (this.isActive(t.id)) continue;
      const runs = await this.loadRuns(t.id);
      if (!runs) continue;
      const it = this.interchange(t, runs);
      if (pointCount(it) > 0) out.push(it);
    }
    return out;
  }

  /** A key that changes whenever a track is added, changed or deleted, for the note about the last file saved. */
  get listKey(): string {
    return this.tracks.map((t) => `${t.id}@${t.updatedAt}`).join('|');
  }

  /** What a file's tracks would do here (tracks/track-import.ts). */
  async planImport(read: readonly InterchangeTrack[]): Promise<TrackImportPlan> {
    const here: TrackSummary[] = [];
    for (const t of this.tracks) {
      const runs = await this.loadRuns(t.id);
      const first = runs?.find((r) => r.points.length > 0)?.points[0];
      here.push({ id: t.id, name: t.name, points: runs ? runs.reduce((n, r) => n + r.points.length, 0) : (t.stats?.points ?? 0), first: first ? [first.lng, first.lat] : null });
    }
    // A track the phone has under an id is never replaced by a file (D46), whether or not its record
    // reads: ids of records that do not read, and of logs with no record, count as here too.
    const known = new Set(here.map((t) => t.id));
    let logs: string[] = [];
    try {
      logs = await this.recorder.list();
    } catch {
      // The records are still counted.
    }
    for (const id of [...this.entries.map((e) => e.id), ...logs]) {
      if (known.has(id)) continue;
      known.add(id);
      here.push({ id, name: '', points: 0, first: null });
    }
    return planTrackImport(here, read, newDocumentId);
  }

  /** Stores the new tracks of a file: the log first, through the recorder, then the record with its figures. */
  async storeImport(plan: TrackImportPlan): Promise<{ added: number; failed: number }> {
    let added = 0;
    let failed = 0;
    for (const { id, track } of plan.add) {
      const runs = segmentsToRuns(track.segments, track.own?.runs);
      try {
        await this.recorder.write(id, writeTrackLog(runs));
      } catch (e) {
        console.warn(`track ${id} from the file could not be stored:`, e);
        failed++;
        continue;
      }
      const now = new Date();
      // A track this app exported comes back as the track it was: its own name (which may be none), its color,
      // where it first came from and when it was made. Any other track is one read from a file, made now.
      const base: Track = track.own ? { ...newTrack(id, track.own.origin, now), createdAt: track.own.createdAt } : newTrack(id, 'import', now);
      let t: Track = { ...base, name: track.own ? track.own.name : track.name, color: track.own ? track.own.color : base.color, notes: track.notes, stats: trackStats(runs) };
      if (validateTrack(t).length) t = { ...base, stats: trackStats(runs) };
      try {
        await this.library.save(t);
      } catch (e) {
        // The log is stored; the list gives it a record when it is read again.
        console.warn(`the record of track ${id} could not be saved:`, e);
      }
      this.runs.set(id, runs);
      added++;
    }
    this.runsVersion++;
    await this.reload();
    if (added && !this.shown) this.setShown(true);
    return { added, failed };
  }

  /** "Read from a file" in the Tracks list: the waypoint tool reads it, for waypoints and tracks alike. */
  readFile(file: File): void {
    this.fileProblem = '';
    this.onReadFile?.(file);
  }
}
