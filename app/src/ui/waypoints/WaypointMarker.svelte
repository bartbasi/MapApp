<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The bar shown while a waypoint's position is marked, for a new waypoint or
  to move one. Folded it sits under the map, which gets shorter; unfolded it
  sits beside the map, as the sketch tool's bar does (the same "placer"
  layout in App.svelte).

  Two ways, as for a sketch's corner (SketchPlacer.svelte):
  - where I stand: the average of the recent good GPS fixes
    (sketch/fix-average.ts), with the accuracy shown as it improves, taken
    when the user says so; with no usable fix the bar says so plainly;
  - on the map: the cross in the middle of the map (MeasureCross.svelte) and
    a Mark here button, never under a fingertip.
  A pin shows where the waypoint would go while the user decides.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Map as MapLibreMap } from 'maplibre-gl';
  import { EMPTY_AVERAGING, addFix, averageOf, type FixAveraging } from '../../sketch/fix-average';
  import { AVERAGE_WAIT_TEXT, MOVED_TEXT, averageText } from '../../sketch/sketch-text';
  import { formatDistance } from '../format';
  import Icon from '../Icon.svelte';
  import type { WaypointsUi } from './waypoints-ui.svelte';
  import { NO_FIX_TEXT } from './waypoint-words';
  import '../sketch/sketch.css';

  interface Props {
    map: MapLibreMap;
    ui: WaypointsUi;
    /** The phone's current fix, or null when there is none fit to use. */
    fix: { lng: number; lat: number; accuracyM: number; timeMs: number; speedMps?: number | null } | null;
    /** Why there is no fix, in words. */
    noFixReason: string;
    positionOn: boolean;
    onTurnOnPosition: () => void;
    /** How much of the map's bottom the position controls cover across its middle, in pixels. */
    coveredBottom: () => number;
  }

  let { map, ui, fix, noFixReason, positionOn, onTurnOnPosition, coveredBottom }: Props = $props();

  const m = $derived(ui.marking!);

  /**
   * While marking on the map, the map's middle (where the cross is) moves up
   * clear of the position controls, as for a sketch: the map is given that
   * much padding at its bottom. The map does not move on screen.
   */
  function padMap(bottom: number) {
    const box = map.getContainer();
    const at = map.unproject([box.clientWidth / 2, (box.clientHeight - bottom) / 2]);
    map.setPadding({ top: 0, left: 0, right: 0, bottom });
    map.setCenter(at);
    ui.crossBottom = bottom;
  }

  $effect(() => {
    if (m.mode !== 'map') return;
    untrack(() => {
      padMap(Math.max(0, Math.min(coveredBottom(), map.getContainer().clientHeight - 160)));
      // Moving a waypoint on the map starts with the cross on it.
      const d = ui.draft;
      if (m.purpose === 'move' && d) map.jumpTo({ center: [d.at.lng, d.at.lat] });
    });
    return () => untrack(() => padMap(0));
  });

  // The cross follows the map's middle.
  $effect(() => {
    if (m.mode !== 'map') {
      untrack(() => (ui.crossAt = null));
      return;
    }
    const onMove = () => {
      const c = map.getCenter();
      ui.crossAt = [c.lng, c.lat];
    };
    map.on('move', onMove);
    untrack(onMove);
    return () => {
      map.off('move', onMove);
      untrack(() => (ui.crossAt = null));
    };
  });

  function markHere() {
    const c = map.getCenter();
    ui.mark({ lng: c.lng, lat: c.lat, accuracyM: null, elevationM: null, source: 'map', time: new Date().toISOString() });
  }

  // ---------------------------------------------------------------- GPS

  /** The good fixes since marking by GPS began, averaged (sketch/fix-average.ts). */
  let averaging = $state.raw<FixAveraging>(EMPTY_AVERAGING);
  $effect(() => {
    const f = fix;
    if (m.mode !== 'gps' || !f) return;
    untrack(() => (averaging = addFix(averaging, { lng: f.lng, lat: f.lat, accuracyM: f.accuracyM, timeMs: f.timeMs, speedMps: f.speedMps })));
  });
  // Marking by GPS again starts a new average.
  $effect(() => {
    void m.mode;
    untrack(() => (averaging = EMPTY_AVERAGING));
  });
  const average = $derived(averageOf(averaging));
  /** The position that would be used now. */
  const gpsNow = $derived(average ? { lng: average.lng, lat: average.lat, accuracyM: average.accuracyM, timeMs: average.timeMs } : fix);

  $effect(() => {
    const g = m.mode === 'gps' ? gpsNow : null;
    untrack(() => (ui.gpsAt = g ? [g.lng, g.lat] : null));
  });
  $effect(() => () => untrack(() => (ui.gpsAt = null)));

  const quality = (meters: number) => (meters <= 3 ? 'Good' : meters <= 6 ? 'Fair' : meters <= 15 ? 'Poor' : 'Too rough');
  const ftText = (meters: number) => formatDistance(meters, { rounding: 'about' }).imperial;

  function useFix() {
    const g = gpsNow;
    if (!g) return;
    ui.mark({ lng: g.lng, lat: g.lat, accuracyM: g.accuracyM, elevationM: null, source: 'gps', time: new Date(g.timeMs).toISOString() });
  }

  const title = $derived(m.purpose === 'move' ? 'Move the waypoint' : 'New waypoint');
</script>

<aside class="placer sk wp-marker" aria-label={title}>
  <header>
    <Icon name="waypoint" size={22} />
    <h2>{title}</h2>
    <button class="icon" onclick={() => ui.back()} aria-label="Back"><Icon name="back" /></button>
  </header>

  <div class="body">
    {#if m.mode === 'gps'}
      <p class="sk-lead">Stand on the spot and hold the phone still.</p>
      {#if fix}
        <div class="acc" class:good={fix.accuracyM <= 3} class:poor={fix.accuracyM > 6}>
          <span class="big">{ftText(fix.accuracyM)}</span>
          <span class="word">{quality(fix.accuracyM)}</span>
          <span class="sk-muted">GPS accuracy now</span>
        </div>
        {#if average}
          <p class="line" aria-live="polite">{averageText(average.count, average.spanS, ftText(average.accuracyM))}</p>
        {:else}
          <p class="sk-muted line">{AVERAGE_WAIT_TEXT}</p>
        {/if}
        {#if averaging.restarted}<p class="sk-muted line">{MOVED_TEXT}</p>{/if}
        <div class="row">
          <button class="sk-btn primary" onclick={useFix}><Icon name="check" />{average ? `Use the average of ${average.count}` : 'Use this position'}</button>
          <button class="sk-btn" onclick={() => ui.setMarkMode('map')}><Icon name="mark-map" />On the map instead</button>
        </div>
      {:else}
        <p class="sk-problem"><Icon name="weak-gps" size={20} /><span>{NO_FIX_TEXT} {noFixReason}</span></p>
        <div class="row">
          {#if !positionOn}<button class="sk-btn primary" onclick={onTurnOnPosition}><Icon name="locate" />Turn on my position</button>{/if}
          <button class="sk-btn" onclick={() => ui.setMarkMode('map')}><Icon name="mark-map" />On the map instead</button>
        </div>
      {/if}
    {:else}
      <p class="sk-lead">Move the map to put the cross on the spot, then tap Mark here.</p>
      <div class="row">
        <button class="sk-btn primary" onclick={markHere}><Icon name="add-point" />Mark here</button>
        <button class="sk-btn" onclick={() => ui.setMarkMode('gps')}><Icon name="standing" />Where I stand</button>
      </div>
    {/if}
  </div>
</aside>

<style>
  .placer {
    flex: none;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    box-shadow: 0 -2px 16px rgba(0, 0, 0, 0.3);
    z-index: 6;
    padding-left: var(--inset-left);
    padding-right: var(--inset-right);
    padding-bottom: var(--inset-bottom);
    max-height: 52%;
  }

  header {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 2px 6px 2px 16px;
    border-bottom: 1px solid var(--line);
    flex: none;
  }

  h2 {
    flex: 1;
    margin: 0;
    font-size: 1.1rem;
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
    padding: 8px 12px 12px;
  }

  .line {
    margin-top: 6px;
  }

  .row {
    display: flex;
    gap: 8px;
    margin-top: 10px;
  }

  .row > .sk-btn {
    flex: 1;
    padding: 0 8px;
    font-size: 0.98rem;
  }

  .acc {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    margin-top: 8px;
    padding: 8px 12px;
    border-radius: 10px;
    background: var(--surface-alt);
  }

  .acc .big {
    font-size: 1.8rem;
    font-weight: 800;
    white-space: nowrap;
  }

  .acc .word {
    font-weight: 800;
    padding: 2px 8px;
    border-radius: 6px;
    background: #ffd98a;
    color: #3d2a00;
  }

  .acc.good .word {
    background: #1f4d2e;
    color: #ffffff;
  }

  .acc.poor .word {
    background: #a3261b;
    color: #ffffff;
  }

  @media (max-width: 599px) {
    .body {
      padding: 6px 12px 10px;
    }
  }

  @media (min-width: 600px) {
    .placer {
      width: 360px;
      max-height: none;
      height: 100%;
      box-shadow: none;
      border-left: 1px solid var(--line-strong);
      padding-left: 0;
      padding-top: var(--inset-top);
    }
  }
</style>
