// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the sketch tool's screens, its bar on the map and the map screen
// share. It lives as long as the app, so a fold or unfold, or a panel opened
// over the tool, keeps what the user typed and where placing had got to.
//
// The tool has two faces:
// - screens in the panel frame (Panel.svelte): the notice on first use, the
//   list of saved sketches, the choice of kind, the three forms, the
//   read-back of a description, and a sketch's own panel;
// - a bar on the map while a sketch is placed (SketchPlacer.svelte): which
//   corner the user stands on, marking it by GPS or on the map, then a
//   second corner or a spot to point the figure at, and the result.
// Sketches are kept through the platform's document store
// (platform/documents.ts), or for the session only where there is none.

import type { LngLatPair } from '../../geo/ground';
import type { DocumentStore } from '../../platform/documents';
import { newDocumentId } from '../../platform/documents';
import type { AliquotStep, Quad } from '../../sketch/aliquot';
import { parseDescription, type ParsedDescription } from '../../sketch/parse-description';
import { directionOnGround, placeSketch, type PlaceProblem, type PlacedSketch } from '../../sketch/place-sketch';
import { DEFAULT_OPTIONS, SKETCH_FORMAT, SKETCH_VERSION, validateSketch, type CornerRef, type GroundPoint, type SavedSketch, type SketchSource } from '../../sketch/saved-sketch';
import { EMPTY_SHAPE_FORM, aimToward, cornerRefs, farCorner, formFromShape, replaceSpan, shapeFromForm, type ShapeField, type ShapeForm } from '../../sketch/sketch-forms';
import { DEFAULT_VIEW, SketchLibrary, type LibraryEntry, type SketchView } from '../../sketch/sketch-library';
import { cornerNamer, partText, placementEditText } from '../../sketch/sketch-text';
import { placementAfterEdit } from '../../sketch/placement-after-edit';
import { deedNorthOptions, type DeedNorth } from '../../sketch/deed-north';
import type { TextSpan } from '../../sketch/calls';
import { sketchBackStep, type MarkMode, type SketchScreen } from './sketch-flow';

export type SketchKind = 'shape' | 'description' | 'part';

/** The order the four corners of a section are marked in: round from the north-west, as on a map. */
export const SECTION_ORDER = ['nw', 'ne', 'se', 'sw'] as const;
export type SectionCorner = (typeof SECTION_ORDER)[number];

export interface Placing {
  /** The sketch being placed, with its placement as far as it has got. */
  work: SavedSketch;
  /** anchor: the corner stood on; aim: a spot to point the figure at; second: a second corner; section: the four corners of a section; result: done. */
  stage: 'anchor' | 'aim' | 'second' | 'section' | 'result';
  /** The corner being marked (anchor, second), or the corner the aim points toward. */
  corner: CornerRef;
  /** A section's corners marked so far, in SECTION_ORDER. */
  sectionPoints: GroundPoint[];
  /** The outer part whose corners are marked: none for the section itself. */
  sectionOuter: AliquotStep[];
  mode: MarkMode;
  /** The screen to go back to. */
  from: SketchScreen;
  /** Saved to the store (or kept for the session) after the last point. */
  saved: boolean;
  /** Why the last point could not be used, or null. */
  problem: PlaceProblem | null;
}

export class SketchUi {
  private library: SketchLibrary;
  /** True when sketches outlast the app closing. */
  keeps = $state(false);
  entries = $state.raw<LibraryEntry[]>([]);
  loaded = $state(false);
  view = $state.raw<SketchView>({ ...DEFAULT_VIEW });
  /** A store problem, in words, until the next success. */
  storeProblem = $state('');
  /** Sketches whose last save failed: listed for this session only, and the list says they are not saved. */
  unsaved = $state.raw<ReadonlySet<string>>(new Set());

  /** The tool is open, in its panel or placing on the map. */
  open = $state(false);
  screen = $state<SketchScreen | null>(null);

  // The forms.
  kind = $state<SketchKind>('shape');
  name = $state('');
  shape = $state<ShapeForm>({ ...EMPTY_SHAPE_FORM });
  shapeErrors = $state.raw<Partial<Record<ShapeField, string>>>({});
  text = $state('');
  /** Draw a description as written, or adjusted so it closes. */
  descFigure = $state<'as-written' | 'adjusted'>('as-written');
  partSteps = $state.raw<AliquotStep[]>([]);
  /** How many of the part's steps name the tract whose corners are marked: 0 is the section. */
  partOuter = $state(0);
  /** The sketch being changed, or null for a new one. */
  editingId = $state<string | null>(null);
  formFrom = $state<'list' | 'view'>('list');
  /** The form as it was when opened, to tell whether anything was typed. */
  private formStart = '';
  /** A question on screen: leave the form without saving (then go back, or close the tool). */
  asking = $state<'discard' | 'discard-close' | null>(null);
  /** The saved sketch whose delete is being asked about. */
  confirmDelete = $state<string | null>(null);
  focused = $state(false);
  keyboardUp = $state(false);
  /** Closes the keyboard: set by the screen that has the text box. */
  closeKeyboard: (() => void) | null = null;
  /** The sketch whose panel is open. */
  viewing = $state<string | null>(null);
  /** A short line after an action, such as "Saved." */
  flash = $state('');

  placing = $state.raw<Placing | null>(null);
  /** While a point is marked on the map: the map's middle, under the cross, for the preview. */
  crossAt = $state.raw<LngLatPair | null>(null);
  /** Where the point under the cross would snap to. */
  snapTarget = $state.raw<LngLatPair | null>(null);
  /** What the point would snap to: a property corner or a property line. */
  snapKind = $state<'corner' | 'line' | null>(null);
  /** While a point is marked on the map: the pixels at the bottom of the map the cross keeps clear of (the position controls). */
  crossBottom = $state(0);
  /** Points marked on the map snap to property corners and lines. */
  snapOn = $state(true);

  /** Called when a sketch should be brought into view on the map. */
  onShow: ((id: string) => void) | null = null;

  constructor(store: DocumentStore) {
    this.library = new SketchLibrary(store);
    this.keeps = store.keeps;
  }

  async load(): Promise<void> {
    try {
      const [entries, view] = await Promise.all([this.library.load(), this.library.loadView()]);
      this.entries = entries;
      this.view = view;
      this.storeProblem = '';
    } catch (e) {
      console.warn('the saved sketches could not be read:', e);
      this.storeProblem = 'The saved sketches could not be read.';
    } finally {
      this.loaded = true;
    }
  }

  private async saveView(v: SketchView): Promise<void> {
    this.view = v;
    try {
      await this.library.saveView(v);
    } catch (e) {
      console.warn('the sketch view settings could not be saved:', e);
    }
  }

  // ------------------------------------------------------------ the tool

  /** Opens the tool: the notice the first time, then the list. */
  openTool(): void {
    this.open = true;
    this.placing = null;
    this.screen = this.view.noticeSeen ? 'list' : 'notice';
  }

  /** Opens a sketch's own panel, as for a tap on it on the map. */
  openSketch(id: string): void {
    this.open = true;
    this.placing = null;
    this.viewing = id;
    this.confirmDelete = null;
    this.screen = this.view.noticeSeen ? 'view' : 'notice';
  }

  /** Opens a sketch's panel from the list: the map moves to the sketch the panel is about. */
  openFromList(id: string): void {
    this.openSketch(id);
    this.onShow?.(id);
  }

  closeTool(): void {
    this.open = false;
    this.screen = null;
    this.placing = null;
    this.asking = null;
    this.confirmDelete = null;
    this.flash = '';
  }

  agreeNotice(): void {
    void this.saveView({ ...this.view, noticeSeen: true });
    this.screen = this.viewing && this.entries.some((e) => e.id === this.viewing) ? 'view' : 'list';
  }

  isShown(id: string): boolean {
    return !this.view.hidden.includes(id);
  }

  setShown(id: string, shown: boolean): void {
    const hidden = this.view.hidden.filter((h) => h !== id);
    if (!shown) hidden.push(id);
    void this.saveView({ ...this.view, hidden });
    if (shown) this.onShow?.(id);
  }

  entry(id: string | null): (LibraryEntry & { ok: true }) | null {
    const e = this.entries.find((x) => x.id === id);
    return e?.ok ? e : null;
  }

  // ------------------------------------------------------------ forms

  private formKey(): string {
    return JSON.stringify([this.kind, this.name, this.shape, this.text, this.descFigure, this.partSteps, this.partOuter]);
  }

  /** Something was typed or picked in the form that is not saved. */
  get dirty(): boolean {
    return (this.screen === 'shape' || this.screen === 'describe' || this.screen === 'check' || this.screen === 'part') && this.formKey() !== this.formStart;
  }

  private beginForm(kind: SketchKind, from: 'list' | 'view'): void {
    this.kind = kind;
    this.formFrom = from;
    this.asking = null;
    this.shapeErrors = {};
    this.screen = kind === 'shape' ? 'shape' : kind === 'description' ? 'describe' : 'part';
    this.formStart = this.formKey();
  }

  newSketch(): void {
    this.screen = 'new';
  }

  startNew(kind: SketchKind): void {
    this.editingId = null;
    this.name = '';
    this.shape = { ...EMPTY_SHAPE_FORM };
    this.text = '';
    this.descFigure = 'as-written';
    this.partSteps = [];
    this.partOuter = 0;
    this.beginForm(kind, 'list');
  }

  /** Opens a saved sketch's form, to change what was typed. */
  edit(id: string): void {
    const e = this.entry(id);
    if (!e) return;
    const src = e.sketch.source;
    this.editingId = id;
    this.name = e.sketch.name;
    this.shape = src.kind === 'rectangle' || src.kind === 'four-sided' ? formFromShape(src) : { ...EMPTY_SHAPE_FORM };
    this.text = src.kind === 'description' ? src.text : '';
    this.descFigure = e.sketch.options.figure;
    this.partSteps = src.kind === 'aliquot' ? src.steps : [];
    this.partOuter = src.kind === 'aliquot' ? src.outer.length : 0;
    this.beginForm(src.kind === 'description' ? 'description' : src.kind === 'aliquot' ? 'part' : 'shape', this.screen === 'view' ? 'view' : 'list');
  }

  /** The description as read now. */
  get parsed(): ParsedDescription {
    return parseDescription(this.text);
  }

  /** Goes from the text to the read-back. */
  check(): void {
    this.closeKeyboard?.();
    this.screen = 'check';
  }

  /** Puts a corrected call back in its place in the text. */
  fixCall(span: TextSpan, replacement: string): void {
    this.text = replaceSpan(this.text, span, replacement);
  }

  /** A description can be saved or placed: at least two lines, and every line read. */
  get descriptionReady(): boolean {
    const p = this.parsed;
    return p.calls.length >= 2 && p.unreadable.length === 0;
  }

  pickPart(step: AliquotStep): void {
    this.partSteps = [...this.partSteps, step];
  }

  undoPart(): void {
    this.partSteps = this.partSteps.slice(0, -1);
    this.partOuter = Math.min(this.partOuter, Math.max(0, this.partSteps.length - 1));
  }

  private defaultName(source: SketchSource): string {
    switch (source.kind) {
      case 'rectangle':
        return `Lot ${source.rectangle.frontageFt} by ${source.rectangle.depthFt}`;
      case 'four-sided':
        return `Lot ${source.fourSided.frontFt} ft front`;
      case 'description':
        return 'Lot from a deed';
      case 'aliquot':
        return source.text;
    }
  }

  /** The source the form describes, or null (with errors shown) when it is not complete. */
  private formSource(): SketchSource | null {
    if (this.kind === 'shape') {
      const got = shapeFromForm(this.shape);
      this.shapeErrors = got.ok ? {} : got.errors;
      return got.ok ? got.source : null;
    }
    if (this.kind === 'description') {
      const p = this.parsed;
      if (!this.descriptionReady) return null;
      return { kind: 'description', text: this.text, calls: p.calls, ties: p.ties };
    }
    return null;
  }

  /**
   * The sketch the form describes, keeping an edited sketch's id and dates,
   * and its placement only where its corners still mean the same corners
   * (placement-after-edit.ts). `said` is what to tell the user about it.
   */
  private formSketch(source: SketchSource): { sketch: SavedSketch; said: string } {
    const now = new Date().toISOString();
    const old = this.entry(this.editingId);
    const base: SavedSketch = {
      format: SKETCH_FORMAT,
      version: SKETCH_VERSION,
      id: old?.sketch.id ?? newDocumentId(),
      name: this.name.trim() || this.defaultName(source),
      createdAt: old?.sketch.createdAt ?? now,
      updatedAt: now,
      source,
      placement: null,
      options: { ...(old?.sketch.options ?? DEFAULT_OPTIONS), figure: source.kind === 'description' ? this.descFigure : 'as-written' },
    };
    if (!old) return { sketch: base, said: 'Saved.' };
    const after = placementAfterEdit(old.sketch, base);
    const placement = after.kind === 'same' || after.kind === 'kept' ? after.placement : null;
    return { sketch: { ...base, placement }, said: placementEditText(after, cornerNamer(after.kind === 'kept' ? source : old.sketch.source)) };
  }

  private async store(s: SavedSketch): Promise<boolean> {
    try {
      await this.library.save(s);
      this.markUnsaved(s.id, false);
      this.entries = this.withUnsaved(await this.library.load());
      this.storeProblem = '';
      return true;
    } catch (e) {
      console.warn('the sketch could not be saved:', e);
      this.storeProblem = 'The sketch could not be saved. It is on the map for now.';
      // Keep it for this session so the work is not lost, and say in the list that it is not saved.
      this.entries = [{ id: s.id, ok: true, sketch: s }, ...this.entries.filter((x) => x.id !== s.id)];
      this.markUnsaved(s.id, true);
      return false;
    }
  }

  /** The stored list with the sketches whose save failed put back in front, so a later save of another does not drop them. */
  private withUnsaved(stored: LibraryEntry[]): LibraryEntry[] {
    const kept = this.entries.filter((e) => this.unsaved.has(e.id) && !stored.some((x) => x.id === e.id));
    return [...kept, ...stored];
  }

  private markUnsaved(id: string, unsaved: boolean): void {
    if (this.unsaved.has(id) === unsaved) return;
    const next = new Set(this.unsaved);
    if (unsaved) next.add(id);
    else next.delete(id);
    this.unsaved = next;
  }

  /** Tries again to save a sketch whose save failed. */
  async retrySave(id: string): Promise<void> {
    const e = this.entry(id);
    if (!e) return;
    if (await this.store(e.sketch)) this.flash = 'Saved.';
  }

  /** Saves the form without placing it ("the evening before"). */
  async saveForLater(): Promise<void> {
    const source = this.formSource();
    if (!source) return;
    const { sketch, said } = this.formSketch(source);
    if (await this.store(sketch)) this.flash = said;
    this.formStart = this.formKey();
    this.viewing = sketch.id;
    this.editingId = sketch.id;
    this.screen = 'view';
  }

  /** Leaves the form without saving, after the user said so. */
  discard(): void {
    const close = this.asking === 'discard-close';
    this.asking = null;
    this.formStart = this.formKey();
    if (close) this.closeTool();
    else this.screen = this.formFrom;
  }

  /** The panel's close button: closes the tool, but asks first if typed text would be lost. True when it closed. */
  requestClose(): boolean {
    if (this.dirty) {
      this.asking = 'discard-close';
      return false;
    }
    this.closeTool();
    return true;
  }

  // ------------------------------------------------------------ placing

  /** Starts placing what the form describes. */
  placeFromForm(): void {
    if (this.kind === 'part') {
      if (this.partSteps.length === 0) return;
      const now = new Date().toISOString();
      const old = this.entry(this.editingId);
      const outer = this.partSteps.slice(0, this.partOuter);
      const text = partText(this.partSteps);
      const stub: GroundPoint = { lng: 0, lat: 0, accuracyM: null, source: 'tap', time: null };
      const work: SavedSketch = {
        format: SKETCH_FORMAT,
        version: SKETCH_VERSION,
        id: old?.sketch.id ?? newDocumentId(),
        name: this.name.trim() || text,
        createdAt: old?.sketch.createdAt ?? now,
        updatedAt: now,
        source: { kind: 'aliquot', text, steps: this.partSteps, outer, corners: { ne: stub, nw: stub, sw: stub, se: stub } },
        placement: null,
        options: old?.sketch.options ?? { ...DEFAULT_OPTIONS },
      };
      this.beginPlacing(work, 'part');
      return;
    }
    const source = this.formSource();
    if (!source) return;
    const { sketch } = this.formSketch(source);
    // What was typed is saved before placing starts, so leaving the map half way never loses it.
    // A sketch already placed keeps its placement until the new one is done.
    void this.store(sketch);
    this.editingId = sketch.id;
    this.formStart = this.formKey();
    this.beginPlacing({ ...sketch, placement: null }, this.screen ?? 'list');
  }

  /** Places a saved sketch again, from its first corner. */
  placeAgain(id: string): void {
    const e = this.entry(id);
    if (!e) return;
    if (e.sketch.source.kind === 'aliquot') {
      this.edit(id);
      this.placeFromForm();
      return;
    }
    this.beginPlacing({ ...e.sketch, placement: null }, this.screen ?? 'list');
  }

  private beginPlacing(work: SavedSketch, from: SketchScreen): void {
    this.closeKeyboard?.();
    const src = work.source;
    this.placing = {
      work,
      stage: src.kind === 'aliquot' ? 'section' : 'anchor',
      corner: 0,
      sectionPoints: [],
      sectionOuter: src.kind === 'aliquot' ? src.outer : [],
      mode: 'choose',
      from,
      saved: false,
      problem: null,
    };
    this.screen = null;
    this.flash = '';
  }

  private update(p: Partial<Placing>): void {
    if (this.placing) this.placing = { ...this.placing, ...p };
  }

  chooseCorner(corner: CornerRef): void {
    this.update({ corner, problem: null });
  }

  setMode(mode: MarkMode): void {
    this.update({ mode, problem: null });
  }

  /** The corners the bar offers to stand on (or to mark second). */
  get corners(): CornerRef[] {
    const p = this.placing;
    if (!p) return [];
    const all = cornerRefs(p.work.source);
    if (p.stage === 'second') return all.filter((c) => c !== p.work.placement?.anchor.corner);
    return all;
  }

  /** Marks the point the bar is asking for. */
  async mark(at: GroundPoint): Promise<void> {
    const p = this.placing;
    if (!p) return;
    const w = p.work;
    if (p.stage === 'section') {
      const pts = [...p.sectionPoints, at];
      if (pts.length < 4) {
        this.update({ sectionPoints: pts, mode: 'choose', problem: null });
        return;
      }
      const corners: Quad<GroundPoint> = { nw: pts[0]!, ne: pts[1]!, se: pts[2]!, sw: pts[3]! };
      const src = w.source.kind === 'aliquot' ? { ...w.source, corners } : w.source;
      const next: SavedSketch = { ...w, source: src, updatedAt: new Date().toISOString() };
      const got = placeSketch(next);
      if (!got.ok) {
        this.update({ sectionPoints: pts, mode: 'choose', problem: got.problem });
        return;
      }
      await this.finish(next, pts);
      return;
    }
    if (p.stage === 'anchor') {
      const next: SavedSketch = { ...w, placement: { anchor: { corner: p.corner, at }, second: null, aim: null, rotationDeg: 0 } };
      if (directionOnGround(next.source)) {
        this.update({ work: next, stage: 'aim', corner: aimToward(next.source, p.corner), mode: 'choose', problem: null });
        return;
      }
      await this.finish(next);
      return;
    }
    if (!w.placement) return;
    if (p.stage === 'aim') {
      const next: SavedSketch = { ...w, placement: { ...w.placement, aim: { toward: p.corner, at }, second: null } };
      const got = placeSketch(next);
      if (!got.ok) return this.update({ problem: got.problem });
      await this.finish(next);
      return;
    }
    if (p.stage === 'second') {
      const next: SavedSketch = { ...w, placement: { ...w.placement, second: { corner: p.corner, at } } };
      const got = placeSketch(next);
      if (!got.ok) return this.update({ problem: got.problem });
      await this.finish(next);
    }
  }

  /** Undoes the last section corner marked. */
  undoSectionCorner(): void {
    const p = this.placing;
    if (p) this.update({ sectionPoints: p.sectionPoints.slice(0, -1), problem: null, mode: 'choose' });
  }

  private async finish(work: SavedSketch, sectionPoints?: GroundPoint[]): Promise<void> {
    const next = { ...work, updatedAt: new Date().toISOString() };
    this.update({ work: next, stage: 'result', mode: 'choose', problem: null, ...(sectionPoints ? { sectionPoints } : {}) });
    const saved = await this.store(next);
    // A sketch just placed is shown, even if it was hidden before.
    if (!this.isShown(next.id)) void this.saveView({ ...this.view, hidden: this.view.hidden.filter((h) => h !== next.id) });
    this.update({ saved });
    this.editingId = next.id;
    this.viewing = next.id;
    this.formStart = this.formKey();
  }

  /** From the result: mark a second corner to turn the figure to. */
  markSecond(): void {
    const p = this.placing;
    if (!p?.work.placement) return;
    this.update({ stage: 'second', corner: farCorner(p.work.source, p.work.placement.anchor.corner), mode: 'choose', problem: null });
  }

  /** From the result: stretch to the second corner, or not. */
  async setStretch(on: boolean): Promise<void> {
    const p = this.placing;
    if (!p) return;
    await this.finish({ ...p.work, options: { ...p.work.options, scaleToSecond: on } });
  }

  /** The sketch as placed so far, for the bar and the map. */
  get placed(): PlacedSketch | null {
    const w = this.placing?.work;
    if (!w) return null;
    const got = placeSketch(w);
    return got.ok ? got.placed : null;
  }

  /** Done placing: back to the map, with the sketch on it. */
  donePlacing(): void {
    const id = this.placing?.work.id;
    this.placing = null;
    this.open = false;
    this.screen = null;
    if (id) this.onShow?.(id);
  }

  /** From the result to the sketch's panel. */
  details(): void {
    const id = this.placing?.work.id ?? null;
    this.placing = null;
    this.viewing = id;
    this.screen = 'view';
  }

  /** The user says which north a placed description uses: it sets the allowance for the figure's turn (deed-north.ts). */
  async setDeedNorth(id: string, choice: DeedNorth): Promise<void> {
    const e = this.entry(id);
    if (!e) return;
    await this.store({ ...e.sketch, options: { ...e.sketch.options, ...deedNorthOptions(choice) }, updatedAt: new Date().toISOString() });
  }

  // ------------------------------------------------------------ the list

  async remove(id: string): Promise<void> {
    this.confirmDelete = null;
    try {
      await this.library.remove(id);
      this.markUnsaved(id, false);
      this.entries = this.withUnsaved(await this.library.load());
    } catch (e) {
      console.warn('the sketch could not be deleted:', e);
      this.storeProblem = 'The sketch could not be deleted.';
      return;
    }
    if (this.view.hidden.includes(id)) void this.saveView({ ...this.view, hidden: this.view.hidden.filter((h) => h !== id) });
    if (this.viewing === id) {
      this.viewing = null;
      if (this.screen === 'view') this.screen = 'list';
    }
  }

  // ------------------------------------------------------------ back

  /** The back press, while the tool is open. Always used: the top level closes the tool. */
  back(): void {
    const p = this.placing;
    const step = sketchBackStep({
      screen: this.screen,
      placing: p ? { stage: p.stage === 'result' ? 'result' : 'mark', mode: p.mode } : null,
      keyboardUp: this.keyboardUp,
      asking: this.asking !== null || this.confirmDelete !== null,
      dirty: this.dirty,
      formFrom: this.formFrom,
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
      case 'mark-choose':
        this.setMode('choose');
        return;
      case 'leave-placing':
        if (p?.stage === 'section' && p.sectionPoints.length > 0) {
          this.undoSectionCorner();
          return;
        }
        this.placing = null;
        this.screen = p?.from === 'view' && p.work.id && this.entry(p.work.id) ? 'view' : (p?.from ?? 'list');
        return;
      case 'screen':
        if (step.screen === 'view' && p) {
          this.details();
          return;
        }
        this.screen = step.screen === 'view' && !this.entry(this.viewing) ? 'list' : step.screen;
        return;
      case 'close':
        this.closeTool();
        return;
    }
  }
}
