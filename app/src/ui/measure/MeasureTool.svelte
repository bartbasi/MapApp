<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The measuring tool's bar. On a narrow screen it sits under the map, which
  gets shorter, so the position readout and the locate button stay in view
  above it; on a wide screen it sits beside the map, as the panels do.

  The user moves the map to put the cross (MeasureCross.svelte) on a spot
  and taps Add point. A point placed within a fingertip of a property corner
  or line moves onto it, unless snapping is off, and the bar says so. The
  words come from measure/measure-view.ts; lengths and areas are measured on
  the ground (geo/ground.ts).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Map as MapLibreMap } from 'maplibre-gl';
  import type { FeatureCollection } from 'geojson';
  import type { LngLatPair } from '../../geo/ground';
  import { EMPTY_MEASURE, measureFeatures } from '../../measure/measure-features';
  import { EMPTY_PATH, addPoint, canClose, closeShape, undo, type MeasurePoint } from '../../measure/measure-path';
  import { measureView } from '../../measure/measure-view';
  import { cornerReachM, snapPoint, snapRadiusM, type SnapTargets } from '../../measure/snap';
  import Icon from '../Icon.svelte';
  import type { MeasureUi } from './measure-ui.svelte';

  interface Props {
    map: MapLibreMap;
    ui: MeasureUi;
    /** The property lines and corners near a point, or null with no property lines installed. */
    snapTargets: ((at: { lng: number; lat: number }, radiusM: number) => Promise<SnapTargets>) | null;
    /** The phone's current GPS fix, or null when there is none fit to start from. */
    fix: { lng: number; lat: number; accuracyM: number } | null;
    /** Why there is no fix to start from, for the button's note. */
    noFixReason: string;
    setFeatures: (data: FeatureCollection) => void;
    onClose: () => void;
  }

  let { map, ui, snapTargets, fix, noFixReason, setFeatures, onClose }: Props = $props();

  const view = $derived(measureView(ui.path, ui.finished ? null : ui.aim, ui.finished || !ui.snapOn ? null : (ui.target?.kind ?? null)));

  /** The map's meters per CSS pixel at a latitude. */
  function metersPerPixel(lat: number): number {
    return (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
  }

  function centre(): LngLatPair {
    const c = map.getCenter();
    return [c.lng, c.lat];
  }

  /** False where the last look found no property lines at all (no parcel archive covers the spot): snapping is then offered as unavailable. */
  let linesHere = $state(true);
  const canSnap = $derived(!!snapTargets && linesHere);

  /** Where a point at `at` would snap, or null. */
  async function snapAt(at: LngLatPair) {
    if (!ui.snapOn || !snapTargets) return null;
    const radius = snapRadiusM(metersPerPixel(at[1]));
    try {
      const targets = await snapTargets({ lng: at[0], lat: at[1] }, cornerReachM(radius));
      linesHere = targets.covered !== false;
      return snapPoint(at, targets, radius);
    } catch (e) {
      console.warn('the property lines near the cross could not be read:', e);
      return null;
    }
  }

  // Follow the map: the cross aims at its middle. Where it would snap is
  // worked out once the map stops, not on every frame of a pan.
  let snapSeq = 0;
  $effect(() => {
    const onMove = () => {
      ui.aim = centre();
      ui.target = null;
    };
    const onEnd = async () => {
      ui.aim = centre();
      const seq = ++snapSeq;
      const s = ui.finished ? null : await snapAt(ui.aim);
      if (seq === snapSeq) ui.target = s ? { at: s.at, kind: s.kind } : null;
    };
    map.on('move', onMove);
    map.on('moveend', onEnd);
    untrack(() => void onEnd());
    return () => {
      map.off('move', onMove);
      map.off('moveend', onEnd);
    };
  });

  // Snapping switched on or off: the preview follows.
  $effect(() => {
    const on = ui.snapOn;
    untrack(() => {
      if (on) void snapAt(centre()).then((s) => (ui.target = s && !ui.finished ? { at: s.at, kind: s.kind } : null));
      else ui.target = null;
    });
  });

  // The map shows the measurement; it is cleared when the tool closes.
  $effect(() => {
    setFeatures(measureFeatures(ui.path, ui.finished ? null : ui.aim, ui.finished || !ui.snapOn ? null : ui.target));
  });
  $effect(() => () => setFeatures(EMPTY_MEASURE));

  async function add() {
    const at = centre();
    const s = await snapAt(at);
    const point: MeasurePoint = { at: s ? s.at : at, snap: s ? s.kind : null, gps: null };
    ui.path = addPoint(ui.path, point);
  }

  function fromPosition() {
    if (!fix) return;
    ui.finished = false;
    ui.path = addPoint(EMPTY_PATH, { at: [fix.lng, fix.lat], snap: null, gps: { accuracyM: fix.accuracyM } });
  }

  function close() {
    ui.path = closeShape(ui.path);
    ui.finished = true;
  }

  function stepBack() {
    ui.finished = false;
    ui.path = undo(ui.path);
  }
</script>

<aside class="measure" aria-label="Measure">
  <header>
    <Icon name="ruler" size={22} />
    <h2>Measure</h2>
    <button class="icon" onclick={onClose} aria-label="Close the measuring tool"><Icon name="close" /></button>
  </header>

  <div class="body">
    <p class="headline">{view.headline}</p>
    {#if view.area}<p class="area">{view.area}</p>{/if}
    {#if view.next}<p class="note">{view.next}</p>{/if}
    {#if view.snap}<p class="note snap"><Icon name="snap" size={18} />{view.snap}</p>{/if}
    {#if view.gps}<p class="note">{view.gps}</p>{/if}
    {#if view.legs.length > 1}
      <p class="legs" aria-label="Each leg">{#each view.legs as leg, i (i)}<span>{leg}</span>{/each}</p>
    {/if}

    {#if ui.finished}
      <div class="row">
        <button class="primary" onclick={() => ui.clear()}><Icon name="ruler" />Measure again</button>
      </div>
      <div class="tools">
        <button onclick={stepBack} disabled={ui.path.points.length === 0}><Icon name="undo" /><span>Undo</span></button>
      </div>
    {:else}
      <div class="row">
        <button class="primary" onclick={add}><Icon name="add-point" />Add point</button>
        <button class="secondary" onclick={() => (ui.finished = true)} disabled={ui.path.points.length < 2}><Icon name="check" />Finish</button>
      </div>
      <div class="tools">
        <button onclick={stepBack} disabled={ui.path.points.length === 0}><Icon name="undo" /><span>Undo</span></button>
        <button onclick={close} disabled={!canClose(ui.path)}><Icon name="close-shape" /><span>Close shape</span></button>
        <button onclick={fromPosition} disabled={!fix} title={fix ? undefined : noFixReason}><Icon name="locate-fix" /><span>From my position</span></button>
        <button onclick={() => (ui.snapOn = !ui.snapOn)} aria-pressed={ui.snapOn && canSnap} disabled={!canSnap}><Icon name="snap" /><span>{canSnap ? `Snap ${ui.snapOn ? 'on' : 'off'}` : 'No lines to snap to'}</span></button>
        <button onclick={() => ui.clear()} disabled={ui.path.points.length === 0}><Icon name="trash" /><span>Clear</span></button>
      </div>
      {#if !fix}<p class="small">{noFixReason}</p>{/if}
    {/if}
  </div>
</aside>

<style>
  .measure {
    flex: none;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    box-shadow: 0 -2px 16px rgba(0, 0, 0, 0.3);
    z-index: 6;
    padding-left: var(--inset-left);
    padding-right: var(--inset-right);
    padding-bottom: var(--inset-bottom);
    max-height: 50%;
  }

  header {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 52px;
    padding: 2px 6px 2px 16px;
    border-bottom: 1px solid var(--line);
    flex: none;
  }

  h2 {
    flex: 1;
    margin: 0;
    font-size: 1.15rem;
    font-weight: 700;
  }

  .icon {
    flex: none;
    width: var(--touch);
    height: var(--touch);
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: var(--surface-alt);
    cursor: pointer;
  }

  .body {
    overflow-y: auto;
    padding: 10px 12px 12px;
  }

  p {
    margin: 0;
  }

  .headline {
    font-size: 1.2rem;
    font-weight: 800;
    line-height: 1.25;
  }

  .area {
    margin-top: 2px;
    font-size: 1.1rem;
    font-weight: 700;
  }

  .note {
    margin-top: 4px;
    font-size: 0.95rem;
    color: var(--text-muted);
  }

  .snap {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--text);
    font-weight: 600;
  }

  .legs {
    margin-top: 6px;
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .legs span {
    white-space: nowrap;
  }

  .row {
    display: flex;
    gap: 8px;
    margin-top: 10px;
  }

  .row button {
    min-height: 52px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border-radius: var(--radius);
    font-weight: 700;
    font-size: 1.05rem;
    cursor: pointer;
  }

  .primary {
    flex: 2;
    border: 0;
    background: var(--accent);
    color: var(--accent-text);
  }

  .secondary {
    flex: 1;
    border: 2px solid var(--accent);
    background: var(--surface);
    color: var(--accent);
  }

  .tools {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
    margin-top: 8px;
  }

  .tools button {
    min-height: 56px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 4px 2px;
    border: 0;
    border-radius: var(--radius);
    background: var(--surface-alt);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.1;
    text-align: center;
    cursor: pointer;
  }

  .tools button[aria-pressed='true'] {
    background: var(--accent);
    color: var(--accent-text);
  }

  button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .small {
    margin-top: 6px;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  /* Narrow screen: as little height as the big targets allow, so the map
     between the top buttons and the readout card stays usable. */
  @media (max-width: 599px) {
    header {
      min-height: 44px;
      padding-top: 0;
      padding-bottom: 0;
    }

    .body {
      padding: 8px 12px 10px;
    }

    .headline {
      font-size: 1.1rem;
    }

    .note,
    .legs,
    .small {
      font-size: 0.85rem;
    }

    .row {
      margin-top: 8px;
    }

    .row button {
      min-height: 50px;
    }

    .tools button {
      min-height: 52px;
    }
  }

  /* Wide screen: beside the map, full height, like a panel. */
  @media (min-width: 600px) {
    .measure {
      width: 360px;
      max-height: none;
      height: 100%;
      box-shadow: none;
      border-left: 1px solid var(--line-strong);
      padding-left: 0;
      padding-top: var(--inset-top);
    }

    .tools {
      grid-template-columns: repeat(3, 1fr);
    }

    .tools button {
      font-size: 0.85rem;
    }
  }
</style>
