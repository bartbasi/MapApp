// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the waypoint tool's screens, its bar on the map and the map screen
// share (D45). It lives as long as the app, so a fold or unfold, or a panel
// opened over the tool, keeps what the user typed and where marking had got
// to.
//
// The tool has two faces:
// - screens in the panel frame (Panel.svelte): the list, a waypoint's panel,
//   the edit form, a photo shown large, and what a file would do;
// - a bar on the map while a position is marked, by GPS or with the cross on
//   the map (WaypointMarker.svelte), for a new waypoint or to move one.
//
// Waypoints are kept through the platform's document store, photos through
// its photo store; where the platform has none, for the session only, and
// the screens say so.
//
// PHOTOS AND SAVING
//
// A photo is stored as soon as it is taken, under a new id, and the form
// points at it. The waypoint's old photo is deleted only once the waypoint's
// document is saved, so a failed save never leaves a waypoint pointing at a
// missing photo. A photo taken during an edit that is thrown away (Cancel,
// back, or a replaced photo before saving) is deleted at once: no saved
// waypoint points at it. At start, photos no waypoint points at are deleted,
// but only when every stored waypoint could be read, since an unreadable one
// may still own its photo.

import type { LngLatPair } from '../../geo/ground';
import { planWaypointImport, readInterchangeFile, type WaypointImportPlan } from '../../interchange/import-plan';
import type { InterchangeTrack } from '../../interchange/items';
import type { TrackImportPlan } from '../../tracks/track-import';
import { savedFileText } from '../tracks/track-words';
import { GEOJSON_MIME, writeGeoJson } from '../../interchange/geojson';
import { GPX_MIME, writeGpx } from '../../interchange/gpx';
import { newDocumentId, type DocumentStore } from '../../platform/documents';
import { exportFileName, type FileSaver } from '../../platform/files-out';
import type { PhotoStore } from '../../platform/photos';
import { newWaypoint, validateWaypoint, type Waypoint, type WaypointColor, type WaypointPosition, type WaypointType } from '../../waypoints/waypoint';
import { DEFAULT_WAYPOINT_VIEW, WaypointLibrary, type WaypointEntry, type WaypointView } from '../../waypoints/waypoint-library';
import { tidySectors } from '../../wind/compass';
import { DraftPhotos, unusedPhotos } from './draft-photos';
import { browserCodec, photoProblemText, preparePhoto, type PhotoCodec, type Picture } from './prepare-photo';
import { applyForm, draftForSave, formFits, formFrom, pickColor, pickType, type WaypointForm } from './waypoint-form';
import { waypointBackStep, type OpenedFrom, type WaypointScreen } from './waypoint-flow';
import { EXPORT_CANCELLED_TEXT, MAX_IMPORT_BYTES, currentFileNote, exportDoneText, importDoneText, listKey, tooLargeText, type FileNote, type ImportFacts } from './waypoint-words';

export type MarkMode = 'gps' | 'map';

export interface Marking {
  purpose: 'new' | 'move';
  mode: MarkMode;
  /** Where the user started from: the list (or a long press) for a new waypoint, the form for a move. */
  from: OpenedFrom;
}

/** What a file the user picked would do, shown before anything is stored. */
export interface ImportReview extends ImportFacts {
  fileName: string;
  /** What would be done with the file's tracks; null where this phone keeps no tracks. */
  tracksPlan: TrackImportPlan | null;
}

/**
 * The tracks' side of a file (ui/tracks/tracks-ui.svelte.ts): a file of
 * waypoints holds the tracks too, and reading one reads its tracks as well.
 */
export interface TrackFileSide {
  /** How many tracks an export would hold. */
  readonly exportCount: number;
  /** The tracks for an export, read. */
  exportable(): Promise<InterchangeTrack[]>;
  /** Changes whenever a track is added, changed or deleted. */
  readonly listKey: string;
  planImport(read: readonly InterchangeTrack[]): Promise<TrackImportPlan>;
  storeImport(plan: TrackImportPlan): Promise<{ added: number; failed: number }>;
}

const okWaypoints = (entries: readonly WaypointEntry[]): Waypoint[] => entries.flatMap((e) => (e.ok ? [e.waypoint] : []));

export class WaypointsUi {
  private readonly library: WaypointLibrary;
  /** True when waypoints outlast the app closing. */
  readonly keeps: boolean;
  /** True when photos outlast the app closing. */
  readonly photosKeep: boolean;
  entries = $state.raw<WaypointEntry[]>([]);
  loaded = $state(false);
  view = $state.raw<WaypointView>({ ...DEFAULT_WAYPOINT_VIEW });
  /** A store problem, in words, until the next success. */
  storeProblem = $state('');

  /** The tool is open, in its panel or marking on the map. */
  open = $state(false);
  screen = $state<WaypointScreen | null>(null);
  /** The waypoint whose panel is open. */
  viewing = $state<string | null>(null);
  /** The saved waypoint whose delete is being asked about. */
  confirmDelete = $state<string | null>(null);
  /** A short line after an action, such as "Saved." */
  flash = $state('');

  // The edit form.
  /** The waypoint being added or edited: its id, position, photo and dates. The typed fields are in `form`. */
  draft = $state.raw<Waypoint | null>(null);
  form = $state<WaypointForm>({ name: '', type: 'corner', customType: '', notes: '', color: 'pink', colorByHand: false });
  isNew = $state(false);
  editFrom = $state<OpenedFrom>('list');
  asking = $state<'discard' | 'discard-close' | null>(null);
  saving = $state(false);
  saveProblem = $state('');
  photoBusy = $state(false);
  photoProblem = $state('');
  private formStart = '';
  /** Which photos of this edit may be deleted, and when (draft-photos.ts). */
  private readonly draftPhotos = new DraftPhotos((id) => void this.dropPhoto(id));

  /** The screen a photo shown large was opened from. */
  photoFrom = $state<OpenedFrom>('view');

  // Marking a position on the map.
  marking = $state.raw<Marking | null>(null);
  /** While marking on the map: the map's middle, under the cross, for the preview pin. */
  crossAt = $state.raw<LngLatPair | null>(null);
  /** While marking by GPS: the position that would be used, for the preview pin. */
  gpsAt = $state.raw<LngLatPair | null>(null);
  /** While marking on the map: the pixels at the bottom of the map the cross keeps clear of. */
  crossBottom = $state(0);

  // Files.
  review = $state.raw<ImportReview | null>(null);
  fileProblem = $state('');
  /** What the last export did, said beside the file buttons while the list is still the list that was saved (waypoint-words.ts). */
  private fileNoteMade = $state.raw<FileNote | null>(null);
  fileBusy = $state(false);
  /** The tracks' side of files, where the phone keeps tracks. */
  trackFiles: TrackFileSide | null = null;
  /** Where "Read from a file" was tapped: the review goes back there when it is done. */
  importFrom = $state<'waypoints' | 'tracks'>('waypoints');
  /** Called when a review opened from the Tracks list is done, with what was done. */
  onImportDone: ((said: string) => void) | null = null;

  focused = $state(false);
  keyboardUp = $state(false);
  /** Closes the keyboard: set by the screen that has the text box. */
  closeKeyboard: (() => void) | null = null;

  /** Called when a spot should be brought into view on the map. */
  onShow: ((at: { lng: number; lat: number }) => void) | null = null;
  /** Called once a waypoint has been deleted, with its id. */
  onRemoved: ((id: string) => void) | null = null;

  constructor(
    store: DocumentStore,
    private readonly photos: PhotoStore,
    readonly fileSaver: FileSaver | null,
    private readonly codec: PhotoCodec<Picture> = browserCodec,
  ) {
    this.library = new WaypointLibrary(store);
    this.keeps = store.keeps;
    this.photosKeep = photos.keeps;
  }

  /** Reads the stored waypoints. True when the list was read and every waypoint in it could be read. */
  async load(): Promise<boolean> {
    try {
      const [entries, view] = await Promise.all([this.library.load(), this.library.loadView()]);
      this.entries = entries;
      this.view = view;
      this.storeProblem = '';
      for (const e of entries) if (!e.ok) console.warn(`waypoint ${e.id} cannot be read:`, e.errors);
      void this.dropUnusedPhotos(entries);
      return entries.every((e) => e.ok);
    } catch (e) {
      console.warn('the saved waypoints could not be read:', e);
      this.storeProblem = 'The saved waypoints could not be read. Close the app and open it again to try once more.';
      return false;
    } finally {
      this.loaded = true;
    }
  }

  /** Deletes photos no waypoint points at, when every waypoint could be read (draft-photos.ts). */
  private async dropUnusedPhotos(entries: readonly WaypointEntry[]): Promise<void> {
    if (!entries.every((e) => e.ok)) return;
    try {
      for (const id of unusedPhotos(entries, await this.photos.list(), (x) => this.draftPhotos.isPending(x))) await this.photos.delete(id);
    } catch (e) {
      console.warn('unused photos could not be cleared:', e);
    }
  }

  private async dropPhoto(id: string): Promise<void> {
    try {
      await this.photos.delete(id);
    } catch (e) {
      // Left behind, it is cleared at the next start.
      console.warn(`photo ${id} could not be deleted:`, e);
    }
  }

  /** Reads the stored list again. False if it could not be read. */
  private async reload(): Promise<boolean> {
    try {
      this.entries = await this.library.load();
      this.storeProblem = '';
      return true;
    } catch (e) {
      console.warn('the saved waypoints could not be read:', e);
      this.storeProblem = 'The saved waypoints could not be read again. Close the app and open it again.';
      return false;
    }
  }

  private async saveView(v: WaypointView): Promise<void> {
    this.view = v;
    try {
      await this.library.saveView(v);
    } catch (e) {
      console.warn('the waypoint view settings could not be saved:', e);
    }
  }

  /** The Layers switch: waypoints drawn on the map or not. */
  setShown(shown: boolean): void {
    if (shown !== this.view.shown) void this.saveView({ ...this.view, shown });
  }

  entry(id: string | null): Waypoint | null {
    const e = this.entries.find((x) => x.id === id);
    return e?.ok ? e.waypoint : null;
  }

  get waypoints(): Waypoint[] {
    return okWaypoints(this.entries);
  }

  /** Counts the changes this screen made to the list, so a note about a file goes even when a change is undone. */
  private listChanges = $state(0);

  /** A key that changes whenever a waypoint is added, changed or deleted. */
  private get listKeyNow(): string {
    return `${this.listChanges}#${listKey(this.entries.map((e) => ({ id: e.id, updatedAt: e.ok ? e.waypoint.updatedAt : 'unreadable' })))}#${this.trackFiles?.listKey ?? ''}`;
  }

  /** What the last export did, or null once the list has changed since. */
  get fileNote(): FileNote | null {
    return currentFileNote(this.fileNoteMade, this.listKeyNow);
  }

  photoStore(): PhotoStore {
    return this.photos;
  }

  // ------------------------------------------------------------ the tool

  /** Opens the tool at its list. */
  openTool(): void {
    this.open = true;
    this.marking = null;
    this.screen = 'list';
    this.flash = '';
    this.fileNoteMade = null;
    this.fileProblem = '';
  }

  /** Opens a waypoint's panel, as for a tap on its pin. */
  openWaypoint(id: string): void {
    this.open = true;
    this.marking = null;
    this.viewing = id;
    this.confirmDelete = null;
    this.flash = '';
    this.screen = 'view';
  }

  /** Opens a waypoint's panel from the list: the map moves to it. */
  openFromList(id: string): void {
    this.openWaypoint(id);
    this.showOnMap(id);
  }

  showOnMap(id: string): void {
    const w = this.entry(id);
    if (w) this.onShow?.(w.at);
  }

  /** Closes the tool. A draft that was not saved is thrown away, with any photo taken for it. */
  closeTool(): void {
    this.throwAwayDraft();
    this.open = false;
    this.screen = null;
    this.marking = null;
    this.asking = null;
    this.confirmDelete = null;
    this.review = null;
    this.flash = '';
  }

  /** The panel's close button and anything else that would close the tool: asks first if changes would be lost. True when it closed. */
  requestClose(): boolean {
    if (this.dirty) {
      this.marking = null;
      this.screen = 'edit';
      this.asking = 'discard-close';
      return false;
    }
    this.closeTool();
    return true;
  }

  // ------------------------------------------------------------ adding and editing

  private formKey(): string {
    const d = this.draft;
    return JSON.stringify([this.form.name, this.form.type, this.form.type === 'custom' ? this.form.customType : '', this.form.notes, this.form.color, d?.at, d?.photo?.id ?? null]);
  }

  /** The form holds changes that are not saved. */
  get dirty(): boolean {
    return this.draft !== null && this.formKey() !== this.formStart;
  }

  private beginEdit(w: Waypoint, isNew: boolean, from: OpenedFrom): void {
    this.draft = w;
    this.form = formFrom(w);
    this.isNew = isNew;
    this.editFrom = from;
    this.draftPhotos.begin(isNew ? null : (w.photo?.id ?? null));
    this.asking = null;
    this.saveProblem = '';
    this.photoProblem = '';
    this.flash = '';
    this.marking = null;
    this.screen = 'edit';
    this.formStart = this.formKey();
  }

  /** Starts a new waypoint: its position is marked first, by GPS or on the map. */
  startNew(mode: MarkMode): void {
    this.throwAwayDraft();
    this.open = true;
    this.flash = '';
    this.marking = { purpose: 'new', mode, from: this.screen === 'view' ? 'view' : 'list' };
    this.screen = null;
  }

  /** A new waypoint at a spot on the map (a long press): the form opens at once. */
  startAt(lngLat: { lng: number; lat: number }): void {
    this.throwAwayDraft();
    this.open = true;
    const at: WaypointPosition = { lng: lngLat.lng, lat: lngLat.lat, accuracyM: null, elevationM: null, source: 'map', time: new Date().toISOString() };
    this.beginEdit(newWaypoint(newDocumentId(), at, this.view.lastType, new Date()), true, 'map');
  }

  /** Opens a saved waypoint's form. */
  edit(id: string): void {
    const w = this.entry(id);
    if (!w) return;
    this.beginEdit(w, false, this.screen === 'view' ? 'view' : 'list');
  }

  setType(t: WaypointType): void {
    this.form = pickType(this.form, t);
  }

  setColor(c: WaypointColor): void {
    this.form = pickColor(this.form, c);
  }

  /** Starts marking a new position for the waypoint being edited. */
  startMove(mode: MarkMode): void {
    if (!this.draft) return;
    this.closeKeyboard?.();
    this.marking = { purpose: 'move', mode, from: 'edit' };
    this.screen = null;
  }

  setMarkMode(mode: MarkMode): void {
    if (this.marking) this.marking = { ...this.marking, mode };
  }

  /** The position the bar was asking for. */
  mark(at: WaypointPosition): void {
    const m = this.marking;
    if (!m) return;
    if (m.purpose === 'new') {
      this.beginEdit(newWaypoint(newDocumentId(), at, this.view.lastType, new Date()), true, m.from);
      return;
    }
    if (!this.draft) return;
    this.draft = { ...this.draft, at };
    this.marking = null;
    this.screen = 'edit';
  }

  /** Leaves marking without a position. */
  leaveMarking(to: WaypointScreen | 'close'): void {
    this.marking = null;
    this.crossAt = null;
    this.gpsAt = null;
    if (to === 'close') this.closeTool();
    else this.screen = to === 'view' && !this.entry(this.viewing) ? 'list' : to;
  }

  /** Throws the draft away: photos taken for it are deleted, the saved waypoint is untouched. */
  private throwAwayDraft(): void {
    if (this.draft) this.draftPhotos.thrownAway();
    this.draft = null;
    this.asking = null;
    this.saveProblem = '';
    this.photoProblem = '';
  }

  /** Cancel in the form, or "Leave it" to the question: the draft is thrown away. */
  discard(): void {
    const close = this.asking === 'discard-close';
    const from = this.editFrom;
    const id = this.draft?.id ?? null;
    this.throwAwayDraft();
    if (close || from === 'map') this.closeTool();
    else if (from === 'view' && id && this.entry(id)) {
      this.viewing = id;
      this.screen = 'view';
    } else this.screen = 'list';
  }

  /** Saves the form. On success the waypoint's panel opens; on failure the form stays, with what went wrong. */
  async save(): Promise<void> {
    const d = this.draft;
    if (!d || this.saving || this.photoBusy || !formFits(this.form)) return;
    const w = applyForm(draftForSave(d, this.entry(d.id)), this.form, new Date());
    const errors = validateWaypoint(w);
    if (errors.length) {
      console.warn('the waypoint would not read back:', errors);
      this.saveProblem = 'This waypoint holds something that cannot be saved. Check the name and the notes.';
      return;
    }
    this.saving = true;
    this.saveProblem = '';
    try {
      await this.library.save(w);
    } catch (e) {
      console.warn('the waypoint could not be saved:', e);
      this.saveProblem = 'The waypoint could not be saved on this phone. Your changes are still here. Try Save again.';
      return;
    } finally {
      this.saving = false;
    }
    // Saved: now the photos it no longer points at can go.
    this.draftPhotos.savedWith(w.photo?.id ?? null);
    this.listChanges++;
    const wasNew = this.isNew;
    this.draft = null;
    // A waypoint just added is shown on the map, even if waypoints were hidden; the next one starts with its type.
    if (wasNew) void this.saveView({ ...this.view, shown: true, lastType: w.type });
    await this.reload();
    if (!this.entry(w.id)) this.entries = [{ id: w.id, ok: true, waypoint: w }, ...this.entries.filter((e) => e.id !== w.id)];
    this.viewing = w.id;
    this.screen = 'view';
    this.flash = 'Saved.';
    // The panel is shorter now than the form was: bring the pin into view above it.
    this.onShow?.(w.at);
  }

  // ------------------------------------------------------------ photos

  /** Makes a photo from a picture the user took or chose, stores it, and puts it in the form. */
  async addPhoto(file: File): Promise<void> {
    const d = this.draft;
    if (!d || this.photoBusy) return;
    this.photoBusy = true;
    this.photoProblem = '';
    try {
      const got = await preparePhoto(file, this.codec);
      const id = newDocumentId();
      await this.photos.put(id, got.jpeg);
      if (this.draft?.id !== d.id) {
        // The form was left while the photo was made.
        void this.dropPhoto(id);
        return;
      }
      this.draftPhotos.added(id, this.draft.photo?.id ?? null);
      this.draft = { ...this.draft, photo: { id, width: got.width, height: got.height } };
    } catch (e) {
      console.warn('the photo could not be added:', e);
      this.photoProblem = photoProblemText(e);
    } finally {
      this.photoBusy = false;
    }
  }

  /** Takes the photo out of the form. A saved waypoint's photo is deleted when the form is saved. */
  removePhoto(): void {
    const d = this.draft;
    if (!d?.photo) return;
    this.draftPhotos.removed(d.photo.id);
    this.draft = { ...d, photo: null };
    this.photoProblem = '';
  }

  showPhoto(from: OpenedFrom): void {
    this.photoFrom = from;
    this.screen = 'photo';
  }

  // ------------------------------------------------------------ good winds

  /**
   * Saves a waypoint with new good wind directions (ui/wind/), with a new
   * `updatedAt`. An edit in progress is left alone: the form does not hold
   * the directions, and its save takes them from the stored waypoint.
   * False when it could not be saved.
   */
  async setGoodWinds(id: string, sectors: number[]): Promise<boolean> {
    const w = this.entry(id);
    if (!w) return false;
    const next: Waypoint = { ...w, goodWinds: tidySectors(sectors), updatedAt: new Date().toISOString() };
    const errors = validateWaypoint(next);
    if (errors.length) {
      console.warn('the good winds would not read back:', errors);
      return false;
    }
    try {
      await this.library.save(next);
    } catch (e) {
      console.warn('the good winds could not be saved:', e);
      return false;
    }
    this.listChanges++;
    if (!(await this.reload()) || !this.entry(id)) this.entries = this.entries.map((e) => (e.id === id ? { id, ok: true, waypoint: next } : e));
    return true;
  }

  // ------------------------------------------------------------ delete

  async remove(id: string): Promise<void> {
    this.confirmDelete = null;
    const photoId = this.entry(id)?.photo?.id ?? null;
    try {
      await this.library.remove(id);
    } catch (e) {
      console.warn('the waypoint could not be deleted:', e);
      this.storeProblem = 'The waypoint could not be deleted. Try again.';
      return;
    }
    // Deleted: its photo can go now, and what else was kept for it (its wind forecast).
    if (photoId) void this.dropPhoto(photoId);
    this.onRemoved?.(id);
    this.listChanges++;
    if (!(await this.reload())) this.entries = this.entries.filter((e) => e.id !== id);
    if (this.viewing === id) {
      this.viewing = null;
      if (this.screen === 'view' || this.screen === 'photo') this.screen = 'list';
    }
    this.flash = 'Deleted.';
  }

  // ------------------------------------------------------------ files

  /** How many tracks "Save to a file" would write beside the waypoints. */
  get trackCount(): number {
    return this.trackFiles?.exportCount ?? 0;
  }

  /** Saves every waypoint, and every finished track, to one file the user places. */
  async exportTo(kind: 'gpx' | 'geojson'): Promise<void> {
    const list = this.waypoints;
    if (!this.fileSaver || (list.length === 0 && this.trackCount === 0) || this.fileBusy) return;
    this.fileBusy = true;
    this.fileProblem = '';
    this.fileNoteMade = null;
    try {
      let tracks: InterchangeTrack[] = [];
      try {
        tracks = (await this.trackFiles?.exportable()) ?? [];
      } catch (e) {
        console.warn('the tracks could not be read for the file:', e);
        this.fileProblem = 'Your tracks could not be read, so no file was made. Try again.';
        return;
      }
      const now = new Date();
      const name = exportFileName(list.length && tracks.length ? 'waypoints-and-tracks' : tracks.length ? 'tracks' : 'waypoints', now, kind);
      const text = kind === 'gpx' ? writeGpx(list, tracks, now) : writeGeoJson(list, tracks);
      const got = await this.fileSaver.saveText({ name, mime: kind === 'gpx' ? GPX_MIME : GEOJSON_MIME, text });
      const key = this.listKeyNow;
      const done = tracks.length ? savedFileText(list.length, tracks.length, name) : exportDoneText(list.length, name);
      this.fileNoteMade = got === 'saved' ? { text: done, saved: true, listKey: key } : { text: EXPORT_CANCELLED_TEXT, saved: false, listKey: key };
    } catch (e) {
      console.warn('the export file could not be saved:', e);
      this.fileProblem = 'The file could not be saved. Your waypoints are unchanged. Try again, or pick another place for the file.';
    } finally {
      this.fileBusy = false;
    }
  }

  /**
   * Reads a file the user picked and shows what it would do. Nothing is
   * stored yet. True when the review is on screen; false with a problem in
   * `fileProblem`.
   */
  async readFile(file: File, from: 'waypoints' | 'tracks' = 'waypoints'): Promise<boolean> {
    this.fileProblem = '';
    this.fileNoteMade = null;
    this.flash = '';
    this.importFrom = from;
    if (file.size > MAX_IMPORT_BYTES) {
      this.fileProblem = tooLargeText(file.size);
      return false;
    }
    this.fileBusy = true;
    try {
      let text: string;
      try {
        text = await file.text();
      } catch (e) {
        console.warn('the picked file could not be opened:', e);
        this.fileProblem = 'The file could not be opened. Try again, or pick another file.';
        return false;
      }
      const got = readInterchangeFile(text, { newId: newDocumentId, now: new Date() });
      if (!got.ok) {
        console.warn('the picked file could not be read:', got.error);
        this.fileProblem = 'This file could not be read. The app reads GPX and GeoJSON files.';
        return false;
      }
      const c = got.contents;
      if (c.skipped.length) console.info('items left out of the file:', c.skipped);
      const plan: WaypointImportPlan = planWaypointImport(this.waypoints, c.waypoints);
      let tracksPlan: TrackImportPlan | null = null;
      if (this.trackFiles) {
        try {
          tracksPlan = await this.trackFiles.planImport(c.tracks);
        } catch (e) {
          console.warn('the tracks on this phone could not be read to compare:', e);
          this.fileProblem = 'Your tracks could not be read to compare with the file. Try again.';
          return false;
        }
      }
      const trackPlan = tracksPlan ? { add: tracksPlan.add.length, same: tracksPlan.same, empty: tracksPlan.empty } : null;
      this.review = { fileName: file.name, plan, skipped: c.skipped.length, cut: c.cutTexts, tracks: c.tracks.length, trackPlan, tracksPlan };
      this.open = true;
      this.marking = null;
      this.screen = 'import';
      return true;
    } finally {
      this.fileBusy = false;
    }
  }

  /** Stores what the file would add and update, then says what was done. */
  async confirmImport(): Promise<void> {
    const r = this.review;
    if (!r || this.fileBusy) return;
    this.fileBusy = true;
    let added = 0;
    let updated = 0;
    let failed = 0;
    try {
      for (const [list, isAdd] of [
        [r.plan.add, true],
        [r.plan.update, false],
      ] as const) {
        for (const w of list) {
          try {
            await this.library.save(w);
            if (isAdd) added++;
            else updated++;
          } catch (e) {
            console.warn(`waypoint ${w.id} from the file could not be saved:`, e);
            failed++;
          }
        }
      }
      let tracksAdded = 0;
      let tracksFailed = 0;
      if (r.tracksPlan && r.tracksPlan.add.length && this.trackFiles) {
        const got = await this.trackFiles.storeImport(r.tracksPlan);
        tracksAdded = got.added;
        tracksFailed = got.failed;
      }
      if (added || updated || tracksAdded) this.listChanges++;
      await this.reload();
      if (added && !this.view.shown) void this.saveView({ ...this.view, shown: true });
      this.review = null;
      this.leaveImport(importDoneText(added, updated, failed, tracksAdded, tracksFailed));
    } finally {
      this.fileBusy = false;
    }
  }

  cancelImport(): void {
    this.review = null;
    this.leaveImport('');
  }

  /** Back from the review: to the list it was opened from. */
  private leaveImport(said: string): void {
    if (this.importFrom === 'tracks' && this.onImportDone) {
      this.importFrom = 'waypoints';
      this.closeTool();
      this.onImportDone(said);
      return;
    }
    this.screen = 'list';
    this.flash = said;
  }

  // ------------------------------------------------------------ back

  /** The back press, while the tool is open. Always used: the top level closes the tool. */
  back(): void {
    const m = this.marking;
    const step = waypointBackStep({
      screen: this.screen,
      marking: m ? { purpose: m.purpose, from: m.from } : null,
      keyboardUp: this.keyboardUp,
      asking: this.asking !== null || this.confirmDelete !== null,
      dirty: this.dirty,
      editFrom: this.editFrom,
      photoFrom: this.photoFrom,
    });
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
      case 'leave-marking':
        this.leaveMarking(step.to);
        return;
      case 'leave-edit':
        this.discard();
        return;
      case 'screen':
        if (this.screen === 'import') {
          this.cancelImport();
          return;
        }
        if (step.screen === 'list') this.review = null;
        this.screen = step.screen === 'view' && !this.entry(this.viewing) ? 'list' : step.screen;
        return;
      case 'close':
        this.closeTool();
        return;
    }
  }
}
