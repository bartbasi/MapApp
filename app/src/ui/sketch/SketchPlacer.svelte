<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The bar shown while a sketch is placed. Folded it sits under the map,
  which gets shorter, so the map, the position readout and the locate button
  stay in view above it; unfolded it sits beside the map, as the panels do
  (the measuring tool's bar works the same way).

  Each point is marked one of two ways, chosen with two large buttons:
  - standing on it: the phone's GPS fix, with its accuracy shown as it
    improves, taken when the user says so;
  - on the map: the cross in the middle of the map (MeasureCross.svelte) and
    a button, never under a fingertip, snapping to a property corner or line
    where the app has property lines, as the measuring tool does.
  The order: the corner stood on; then, for a lot whose direction was not
  typed, a spot along its front line (or a second corner); then the result,
  from which a second corner can be marked.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Map as MapLibreMap } from 'maplibre-gl';
  import type { LngLatPair } from '../../geo/ground';
  import { cornerReachM, snapPoint, snapRadiusM, type SnapTargets } from '../../measure/snap';
  import { METERS_PER_FOOT } from '../../sketch/calls';
  import { directionOnGround } from '../../sketch/place-sketch';
  import type { CornerRef, GroundPoint } from '../../sketch/saved-sketch';
  import {
    aimText,
    cornerName,
    NOTICE_SHORT,
    NOT_KEPT_TEXT,
    placeProblemText,
    sectionCornerText,
    shapeCornerName,
    twoPointText,
    uncertaintyText,
  } from '../../sketch/sketch-text';
  import { TAPPED_POINT_ACCURACY_M } from '../../sketch/uncertainty';
  import { EMPTY_AVERAGING, addFix, averageOf, type FixAveraging } from '../../sketch/fix-average';
  import { AVERAGE_WAIT_TEXT, MOVED_TEXT, averageText } from '../../sketch/sketch-text';
  import { formatDistance } from '../format';
  import Icon from '../Icon.svelte';
  import FigureDiagram from './FigureDiagram.svelte';
  import PartDiagram from './PartDiagram.svelte';
  import { SECTION_ORDER, type SketchUi } from './sketch-ui.svelte';
  import './sketch.css';

  interface Props {
    map: MapLibreMap;
    ui: SketchUi;
    /** The phone's current fix, or null when there is none fit to use. */
    fix: { lng: number; lat: number; accuracyM: number; timeMs: number; speedMps?: number | null } | null;
    /** Why there is no fix, in words. */
    noFixReason: string;
    positionOn: boolean;
    onTurnOnPosition: () => void;
    /** The property lines and corners near a point, or null with no property lines. */
    snapTargets: ((at: { lng: number; lat: number }, radiusM: number) => Promise<SnapTargets>) | null;
    /** How much of the map's bottom the position controls cover across its middle, in pixels. */
    coveredBottom: () => number;
  }

  let { map, ui, fix, noFixReason, positionOn, onTurnOnPosition, snapTargets, coveredBottom }: Props = $props();

  /**
   * While a point is marked on the map, the map's middle (where the cross
   * is) moves up clear of the position readout and the locate button, which
   * on a narrow screen reach across the middle of a short map: the map is
   * given that much padding at its bottom, and the cross is drawn at the
   * middle of what is left. The map does not move on screen when this
   * happens.
   */
  function padMap(bottom: number) {
    const box = map.getContainer();
    const at = map.unproject([box.clientWidth / 2, (box.clientHeight - bottom) / 2]);
    map.setPadding({ top: 0, left: 0, right: 0, bottom });
    map.setCenter(at);
    ui.crossBottom = bottom;
  }

  $effect(() => {
    if (p.mode !== 'map') return;
    untrack(() => padMap(Math.max(0, Math.min(coveredBottom(), map.getContainer().clientHeight - 160))));
    return () => untrack(() => padMap(0));
  });

  const p = $derived(ui.placing!);
  const src = $derived(p.work.source);
  const placed = $derived(ui.placed);

  /** A corner's name: by its place for a rectangle or four-sided lot. */
  function name(ref: CornerRef): string {
    if (typeof ref === 'number' && (src.kind === 'rectangle' || src.kind === 'four-sided')) return shapeCornerName(ref, src.kind === 'rectangle' ? src.rectangle.start : src.fourSided.start);
    return cornerName(ref);
  }
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  const sectionNext = $derived(p.stage === 'section' ? SECTION_ORDER[Math.min(3, p.sectionPoints.length)]! : null);
  /** What is being marked, as the bar's question. */
  const question = $derived.by(() => {
    switch (p.stage) {
      case 'anchor':
        return 'Which corner are you on?';
      case 'second':
        return 'Which corner is your second point?';
      case 'aim':
        return src.kind === 'description' ? `Which way does the line toward ${name(p.corner)} run?` : 'Which way does the front line run?';
      case 'section':
        return `${sectionCornerText(sectionNext!, p.sectionOuter)} (${p.sectionPoints.length + 1} of 4)`;
      default:
        return '';
    }
  });
  const targetWord = $derived(p.stage === 'aim' ? 'spot' : 'corner');

  // ---------------------------------------------------------------- GPS

  /** The last readings' accuracies, oldest first, while waiting on a corner. */
  let history = $state<number[]>([]);
  $effect(() => {
    const f = fix;
    if (p.mode !== 'gps' || !f) return;
    untrack(() => (history = [...history.slice(-23), f.accuracyM]));
  });
  $effect(() => {
    if (p.mode !== 'gps') untrack(() => (history = []));
  });
  const best = $derived(history.length ? Math.min(...history) : null);
  const quality = (m: number) => (m <= 3 ? 'Good' : m <= 6 ? 'Fair' : m <= 15 ? 'Poor' : 'Too rough');
  const ftText = (m: number) => formatDistance(m, { rounding: 'about' }).imperial;

  /** The good fixes since the user stood on the spot, averaged (sketch/fix-average.ts). */
  let averaging = $state.raw<FixAveraging>(EMPTY_AVERAGING);
  $effect(() => {
    const f = fix;
    if (p.mode !== 'gps' || !f) return;
    untrack(() => (averaging = addFix(averaging, { lng: f.lng, lat: f.lat, accuracyM: f.accuracyM, timeMs: f.timeMs, speedMps: f.speedMps })));
  });
  // A new point to stand on starts a new average.
  $effect(() => {
    void p.mode;
    void p.stage;
    void p.corner;
    void p.sectionPoints.length;
    untrack(() => (averaging = EMPTY_AVERAGING));
  });
  const average = $derived(averageOf(averaging));

  function useFix() {
    if (!fix) return;
    const a = average;
    const at: GroundPoint = a
      ? { lng: a.lng, lat: a.lat, accuracyM: a.accuracyM, source: 'gps', time: new Date(a.timeMs).toISOString() }
      : { lng: fix.lng, lat: fix.lat, accuracyM: fix.accuracyM, source: 'gps', time: new Date(fix.timeMs).toISOString() };
    void ui.mark(at);
  }

  // ---------------------------------------------------------------- the map's cross

  function metersPerPixel(lat: number): number {
    return (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
  }

  const centre = (): LngLatPair => {
    const c = map.getCenter();
    return [c.lng, c.lat];
  };

  /** False where the last look found no property lines at all to snap to. */
  let linesHere = $state(true);
  const canSnap = $derived(!!snapTargets && linesHere);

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

  // While marking on the map, follow the map's middle; work out the snap once it stops.
  let seq = 0;
  $effect(() => {
    if (p.mode !== 'map') {
      untrack(() => {
        ui.crossAt = null;
        ui.snapTarget = null;
      });
      return;
    }
    void ui.snapOn;
    const onMove = () => {
      ui.crossAt = centre();
      ui.snapTarget = null;
    };
    const onEnd = async () => {
      const at = centre();
      ui.crossAt = at;
      const n = ++seq;
      const s = await snapAt(at);
      if (n === seq) {
        ui.snapTarget = s ? s.at : null;
        ui.snapKind = s ? s.kind : null;
      }
    };
    map.on('move', onMove);
    map.on('moveend', onEnd);
    untrack(() => void onEnd());
    return () => {
      map.off('move', onMove);
      map.off('moveend', onEnd);
    };
  });

  async function markHere() {
    const at = centre();
    const s = await snapAt(at);
    const pt = s ? s.at : at;
    void ui.mark({ lng: pt[0], lat: pt[1], accuracyM: null, source: 'tap', time: new Date().toISOString() });
  }

  // ---------------------------------------------------------------- the result

  const fitLines = $derived.by((): string[] => {
    if (!placed) return [];
    const pl = p.work.placement;
    if (placed.fit && pl?.second) {
      const ft = (m: number | null) => (m ?? TAPPED_POINT_ACCURACY_M) / METERS_PER_FOOT;
      return twoPointText(placed.fit, placed.scale !== 1, Math.hypot(ft(pl.anchor.at.accuracyM), ft(pl.second.at.accuracyM)), !directionOnGround(src), src.kind === 'description' ? 'description' : 'sizes');
    }
    if (placed.aimFit && pl?.aim) return aimText(placed.aimFit, name(pl.aim.toward)).slice(0, 1);
    return [];
  });
  const howFar = $derived(placed ? uncertaintyText(placed.uncertainty, !!(placed.fit || placed.aimFit), !!placed.aimFit && !placed.fit, directionOnGround(src)) : []);
</script>

<aside class="placer sk" aria-label="Place the sketch">
  <header>
    <Icon name="sketch" size={22} />
    <h2>{p.stage === 'result' ? p.work.name : p.stage === 'section' ? 'Mark the corners' : 'Place the sketch'}</h2>
    <button class="icon" onclick={() => ui.back()} aria-label="Back"><Icon name="back" /></button>
  </header>

  <div class="body">
    {#if p.stage === 'result'}
      {#if placed}
        <p class="sk-lead">{howFar[0]}</p>
        {#each fitLines.filter((l, i) => i === 0 || /^(?:The figure was turned|That difference|It was stretched|It was shrunk)/.test(l)) as line (line)}<p class="line">{line}</p>{/each}
        {#if placed.fit}
          <label class="stretch">
            <input type="checkbox" checked={p.work.options.scaleToSecond} onchange={(e) => void ui.setStretch(e.currentTarget.checked)} />
            <span>Stretch it to fit my two points</span>
          </label>
        {/if}
      {/if}
      <p class="sk-muted line">{p.saved ? (ui.keeps ? 'Saved on this phone.' : NOT_KEPT_TEXT) : 'Saving...'}</p>
      <div class="row">
        <button class="sk-btn primary" onclick={() => ui.donePlacing()}><Icon name="check" />Done</button>
        {#if src.kind !== 'aliquot'}
          <button class="sk-btn" onclick={() => ui.markSecond()}><Icon name="place" />{p.work.placement?.second ? 'Second corner again' : 'Mark a second corner'}</button>
        {/if}
      </div>
      <button class="sk-btn plain wide more" onclick={() => ui.details()}><Icon name="info" />All about this sketch</button>
    {:else if p.mode === 'choose'}
      <p class="sk-lead">{question}</p>
      {#if p.stage === 'section'}
        <div class="section">
          <PartDiagram steps={p.work.source.kind === 'aliquot' ? p.work.source.steps : []} outer={p.sectionOuter} done={p.sectionPoints.length} size={96} />
          <p class="sk-muted">Stand on that corner, or put the cross on it on the map. A road crossing on the section line will do.</p>
        </div>
      {:else}
        <div class="figure">
          <FigureDiagram
            source={src}
            figure={p.work.options.figure}
            selected={p.stage === 'aim' ? (p.work.placement?.anchor.corner ?? null) : p.corner}
            toward={p.stage === 'aim' ? p.corner : null}
            marked={p.stage === 'second' && p.work.placement ? [p.work.placement.anchor.corner] : []}
            onPick={p.stage === 'aim' ? undefined : (c) => ui.chooseCorner(c)}
            height={104}
          />
        </div>
        {#if p.stage !== 'aim'}
          <div class="corners" role="group" aria-label="Corners">
            {#each ui.corners as c (c)}
              <button aria-pressed={c === p.corner} onclick={() => ui.chooseCorner(c)} aria-label={cap(name(c))}>{c === 'commencement' ? 'C' : c + 1}</button>
            {/each}
          </div>
          <p class="picked">{cap(name(p.corner))}</p>
        {:else}
          <p class="sk-muted">Point at any spot along that line: the far corner, a fence along it, or the sidewalk's edge. The farther away, the better.</p>
        {/if}
      {/if}
      {#if p.problem}<p class="sk-problem"><Icon name="caution" size={20} /><span>{placeProblemText(p.problem)}</span></p>{/if}
      <div class="row">
        <button class="sk-btn primary" onclick={() => ui.setMode('gps')}>
          <Icon name="standing" />{p.stage === 'aim' ? 'I walked to a spot on it' : `I am standing on it`}
        </button>
        <button class="sk-btn" onclick={() => ui.setMode('map')}><Icon name="mark-map" />{p.stage === 'aim' ? 'Point on the map' : 'Mark it on the map'}</button>
      </div>
      {#if p.stage === 'aim'}
        <button class="sk-btn plain wide more" onclick={() => ui.markSecond()}><Icon name="place" />Mark a second corner instead</button>
      {:else if p.stage === 'section' && p.sectionPoints.length > 0}
        <button class="sk-btn plain wide more" onclick={() => ui.undoSectionCorner()}><Icon name="undo" />Take back the last corner</button>
      {/if}
      {#if p.stage === 'anchor' || p.stage === 'section'}<div class="short"><p>{NOTICE_SHORT}</p></div>{/if}
    {:else if p.mode === 'gps'}
      <p class="sk-lead">{p.stage === 'aim' ? 'Stand on a spot along the line.' : p.stage === 'section' ? `Stand on ${sectionCornerText(sectionNext!, p.sectionOuter).toLowerCase()}.` : `Stand on ${name(p.corner)}.`} Hold the phone still over it.</p>
      {#if fix}
        <div class="acc" class:good={fix.accuracyM <= 3} class:poor={fix.accuracyM > 6}>
          <span class="big">{ftText(fix.accuracyM)}</span>
          <span class="word">{quality(fix.accuracyM)}</span>
          <svg class="spark" viewBox="0 0 120 30" aria-label="GPS accuracy over the last readings, lower is better" role="img">
            {#each history as a, i (i)}
              {@const h = Math.max(2, Math.min(28, (a / 20) * 28))}
              <rect x={i * 5} y={30 - h} width="4" height={h} rx="1" />
            {/each}
          </svg>
        </div>
        <p class="sk-muted line">GPS accuracy now{best !== null && best < fix.accuracyM ? `; the best so far was ${ftText(best)}` : ''}. It gets smaller as the fix improves. Take it when it stops getting better.</p>
        {#if average}
          <p class="line avg" aria-live="polite">{averageText(average.count, average.spanS, ftText(average.accuracyM))}</p>
        {:else}
          <p class="sk-muted line">{AVERAGE_WAIT_TEXT}</p>
        {/if}
        {#if averaging.restarted}<p class="sk-muted line">{MOVED_TEXT}</p>{/if}
        {#if fix.accuracyM > 10}<p class="sk-muted line">At {ftText(fix.accuracyM)} the sketch will be off by at least that much.</p>{/if}
        <div class="row">
          <button class="sk-btn primary" onclick={useFix}><Icon name="check" />{average ? `Use the average of ${average.count}` : 'Use this position'}</button>
          <button class="sk-btn" onclick={() => ui.setMode('map')}><Icon name="mark-map" />On the map instead</button>
        </div>
      {:else}
        <p class="sk-problem"><Icon name="weak-gps" size={20} /><span>{noFixReason}</span></p>
        <div class="row">
          {#if !positionOn}<button class="sk-btn primary" onclick={onTurnOnPosition}><Icon name="locate" />Turn on my position</button>{/if}
          <button class="sk-btn" onclick={() => ui.setMode('map')}><Icon name="mark-map" />On the map instead</button>
        </div>
      {/if}
    {:else}
      <p class="sk-lead">
        {p.stage === 'aim' ? 'Put the cross on a spot along the line, then tap Point here.' : p.stage === 'section' ? `Put the cross on ${sectionCornerText(sectionNext!, p.sectionOuter).toLowerCase()}.` : `Put the cross on ${name(p.corner)}.`}
      </p>
      {#if ui.snapTarget}<p class="note snap"><Icon name="snap" size={18} />{ui.snapKind === 'corner' ? 'It will snap to the property corner in the double yellow ring.' : 'It will snap to the spot on the property line in the yellow ring.'}</p>{/if}
      <div class="row">
        <button class="sk-btn primary" onclick={() => void markHere()}><Icon name="add-point" />{p.stage === 'aim' ? 'Point here' : 'Mark this corner'}</button>
        <button class="sk-btn" onclick={() => ui.setMode('gps')}><Icon name="standing" />Use my position</button>
      </div>
      <div class="tools">
        <button onclick={() => (ui.snapOn = !ui.snapOn)} aria-pressed={ui.snapOn && canSnap} disabled={!canSnap}>
          <Icon name="snap" /><span>{canSnap ? `Snap to property corners ${ui.snapOn ? 'on' : 'off'}` : 'No property lines here to snap to'}</span>
        </button>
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
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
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

  .more {
    margin-top: 8px;
  }

  .figure {
    max-width: 260px;
    margin: 4px auto 0;
  }

  .section {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 6px;
  }

  .corners {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    margin-top: 6px;
  }

  .corners button {
    min-width: 48px;
    min-height: 48px;
    border: 2px solid var(--line-strong);
    border-radius: 50%;
    background: var(--surface);
    font: inherit;
    font-weight: 800;
    font-size: 1.1rem;
    cursor: pointer;
  }

  .corners button[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-text);
  }

  .picked {
    margin-top: 4px;
    text-align: center;
    font-weight: 700;
  }

  .short {
    margin-top: 10px;
    padding: 6px 10px;
    border-radius: 8px;
    background: #fff4d6;
    border: 1px solid #c99a2e;
    color: #3d2a00;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .acc {
    display: flex;
    align-items: center;
    gap: 12px;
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

  .spark {
    flex: 1;
    min-width: 60px;
    height: 30px;
  }

  .spark rect {
    fill: #4a463e;
  }

  .stretch {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    margin-top: 6px;
    font-weight: 600;
    cursor: pointer;
  }

  .stretch input {
    width: 24px;
    height: 24px;
    accent-color: var(--accent);
  }

  .note.snap {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 6px;
    font-weight: 600;
  }

  .tools {
    margin-top: 8px;
  }

  .tools button {
    width: 100%;
    min-height: 48px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 12px;
    border: 0;
    border-radius: var(--radius);
    background: var(--surface-alt);
    font: inherit;
    font-size: 0.9rem;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .tools button[aria-pressed='true'] {
    background: var(--accent);
    color: var(--accent-text);
  }

  .tools button:disabled {
    opacity: 0.55;
    cursor: default;
  }

  /* Narrow screen: as little height as the large targets allow. */
  @media (max-width: 599px) {
    .body {
      padding: 6px 12px 10px;
    }

    .row {
      margin-top: 8px;
    }
  }

  /* Wide screen: beside the map, full height, like a panel. */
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

    .figure {
      max-width: 300px;
    }
  }
</style>
