<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A sketch's own panel, opened from the list or by tapping the sketch on the
  map. From the top: the notice; how far off the lines may be; what can be
  done with it; then its direction, its closure and area, when and how it
  was placed, what was typed, and the key to what is on the map. Every
  sentence comes from sketch/sketch-text.ts.
-->
<script lang="ts">
  import { aliquotPart } from '../../sketch/aliquot';
  import { METERS_PER_FOOT } from '../../sketch/calls';
  import { closureVerdict, findFaults } from '../../sketch/closure';
  import { parseDescription } from '../../sketch/parse-description';
  import { directionOnGround, placeSketch, sketchFigure } from '../../sketch/place-sketch';
  import type { CornerRef, SavedSketch } from '../../sketch/saved-sketch';
  import {
    adjustedText,
    ALIQUOT_TEXT,
    aimText,
    aliquotSizeText,
    areaText,
    bearingBasisText,
    callPlainText,
    closureText,
    cornerName,
    faultText,
    feetText,
    MARK_ROLE_TEXT,
    NOT_KEPT_TEXT,
    placedHowText,
    placeProblemText,
    shapeCornerName,
    shapeDirectionText,
    sketchKindText,
    twoPointText,
    uncertaintyText,
  } from '../../sketch/sketch-text';
  import { TAPPED_POINT_ACCURACY_M } from '../../sketch/uncertainty';
  import { DEED_NORTH_LABELS, DEED_NORTH_QUESTION, deedNorthOf } from '../../sketch/deed-north';
  import Icon from '../Icon.svelte';
  import FigureDiagram from './FigureDiagram.svelte';
  import SketchNotice from './SketchNotice.svelte';
  import SketchSwatch from './SketchSwatch.svelte';
  import type { SketchUi } from './sketch-ui.svelte';

  interface Props {
    ui: SketchUi;
    sketch: SavedSketch;
  }

  /** A question opened in place is brought into view, so its buttons are not below the fold. */
  function inView(el: HTMLElement) {
    requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  let { ui, sketch }: Props = $props();

  const got = $derived(placeSketch(sketch));
  const placed = $derived(got.ok ? got.placed : null);
  const shown = $derived(ui.isShown(sketch.id));
  const src = $derived(sketch.source);
  const fig = $derived(sketchFigure(src));
  const pl = $derived(sketch.placement);

  /** A corner's name: by its place for a rectangle or four-sided lot, by its number otherwise. */
  const name = (ref: CornerRef) =>
    typeof ref === 'number' && (src.kind === 'rectangle' || src.kind === 'four-sided') ? shapeCornerName(ref, src.kind === 'rectangle' ? src.rectangle.start : src.fourSided.start) : cornerName(ref);

  const direction = $derived.by((): string[] => {
    if (!placed) return [];
    if (placed.fit && pl?.second) {
      const ft = (m: number | null) => (m ?? TAPPED_POINT_ACCURACY_M) / METERS_PER_FOOT;
      return twoPointText(placed.fit, placed.scale !== 1, Math.hypot(ft(pl.anchor.at.accuracyM), ft(pl.second.at.accuracyM)), !directionOnGround(src), src.kind === 'description' ? 'description' : 'sizes');
    }
    if (placed.aimFit && pl?.aim) return aimText(placed.aimFit, name(pl.aim.toward));
    const far = Math.max(0, ...placed.uncertainty.perCornerFt.map((_, i) => Math.hypot(...distanceFrom(i))));
    if (src.kind === 'description') return [bearingBasisText(sketch.options.bearingBasis, far, false, sketch.options.turnAllowanceDeg)];
    if (src.kind === 'rectangle' && src.rectangle.frontBearingDeg !== null) return [shapeDirectionText(src.rectangle.frontBearingDeg, far)];
    if (src.kind === 'four-sided' && src.fourSided.frontBearingDeg !== null) return [shapeDirectionText(src.fourSided.frontBearingDeg, far)];
    return [];
  });

  /** A corner's offset from the anchor corner in the plane, in feet. */
  function distanceFrom(i: number): [number, number] {
    if (!fig || !pl || pl.anchor.corner === 'commencement') return [0, 0];
    const t = sketch.options.figure === 'adjusted' ? fig.adjusted : fig.asWritten;
    const a = t.points[pl.anchor.corner]!;
    const b = t.points[i]!;
    return [b[0] - a[0], b[1] - a[1]];
  }

  const closure = $derived.by((): string[] => {
    if (src.kind !== 'description' || !fig) return [];
    const v = closureVerdict(fig.asWritten);
    const out = [closureText(fig.asWritten.closure, v)];
    if (v === 'does-not-close' || v === 'closes-loosely') out.push(...faultText(findFaults(src.calls), src.calls));
    if (sketch.options.figure === 'adjusted' && fig.asWritten.closure.gapFt > 0) out.push(adjustedText(fig.asWritten.closure.gapFt));
    return out;
  });

  const area = $derived.by((): string[] => {
    if (src.kind === 'aliquot') {
      const c = src.corners;
      const part = aliquotPart({ ne: [c.ne.lng, c.ne.lat], nw: [c.nw.lng, c.nw.lat], sw: [c.sw.lng, c.sw.lat], se: [c.se.lng, c.se.lat] }, src.steps, src.outer);
      return part.ok ? aliquotSizeText(part.part) : [];
    }
    const sqft = placed ? placed.areaSqFt : fig ? (sketch.options.figure === 'adjusted' ? fig.adjusted : fig.asWritten).areaSqFt : null;
    if (sqft === null) return [];
    const stated = src.kind === 'description' ? statedArea(src.text) : null;
    return areaText(sqft, stated);
  });

  /** The area the description states: the stored calls do not keep it, so it is read again from the typed text. */
  function statedArea(text: string): number | null {
    return parseDescription(text).statedArea?.sqft ?? null;
  }

  const typed = $derived.by((): string[] => {
    if (src.kind === 'rectangle') return [`Frontage ${feetText(src.rectangle.frontageFt)}, depth ${feetText(src.rectangle.depthFt)}.`];
    if (src.kind === 'four-sided') {
      const s = src.fourSided;
      return [`Front ${feetText(s.frontFt)}, right side ${feetText(s.rightFt)}, back ${feetText(s.backFt)}, left side ${feetText(s.leftFt)}.`, `The angle inside the front left corner is ${s.frontLeftAngleDeg} degrees.`];
    }
    if (src.kind === 'aliquot') return [`${src.text}, drawn from the four corners of ${src.outer.length === 0 ? 'the section' : `the ${src.outer.length} larger part you gave`}.`];
    return [];
  });

  const roles = $derived([...new Set(placed?.marks.map((m) => m.role) ?? [])]);
</script>

<div class="details">
  <SketchNotice kind={src.kind} />

  <p class="kind">{sketchKindText(sketch)}</p>
  {#if placed}
    {#each uncertaintyText(placed.uncertainty, !!(placed.fit || placed.aimFit), !!placed.aimFit && !placed.fit, directionOnGround(src)) as line, i (i)}
      <p class={i === 0 ? 'sk-lead' : 'sk-muted gapped'}>{line}</p>
    {/each}
  {:else if !got.ok}
    <p class="sk-lead">{placeProblemText(got.problem)}</p>
  {/if}
  {#if !ui.keeps}<p class="sk-muted gapped">{NOT_KEPT_TEXT}</p>{/if}

  {#if ui.confirmDelete === sketch.id}
    <div class="sk-ask" use:inView role="group" aria-label={`Delete ${sketch.name}`}>
      <strong>Delete {sketch.name} from this phone?</strong>
      <div class="sk-actions">
        <button class="sk-btn danger solid" onclick={() => void ui.remove(sketch.id)}><Icon name="trash" />Delete</button>
        <button class="sk-btn plain" onclick={() => (ui.confirmDelete = null)}>Keep it</button>
      </div>
    </div>
  {:else}
    <div class="acts">
      <button onclick={() => ui.setShown(sketch.id, !shown)} aria-pressed={shown && !!placed} disabled={!placed}>
        <Icon name={shown ? 'shown' : 'hidden'} /><span>{shown ? 'On map' : 'Hidden'}</span>
      </button>
      <button onclick={() => ui.edit(sketch.id)}><Icon name="edit" /><span>Change</span></button>
      <button onclick={() => ui.placeAgain(sketch.id)}><Icon name="place" /><span>{pl || src.kind === 'aliquot' ? 'Place again' : 'Place it'}</span></button>
      <button class="del" onclick={() => (ui.confirmDelete = sketch.id)}><Icon name="trash" /><span>Delete</span></button>
    </div>
  {/if}
  {#if ui.flash}<p class="sk-good"><Icon name="check" size={20} /><span>{ui.flash}</span></p>{/if}

  {#if direction.length > 0}
    <h3>Direction</h3>
    {#each direction as line (line)}<p class="line">{line}</p>{/each}
    {#if src.kind === 'description' && placed && pl && !pl.second && !pl.aim && deedNorthOf(sketch.options) !== null}
      <div class="north" role="group" aria-label={DEED_NORTH_QUESTION}>
        <p class="line">{DEED_NORTH_QUESTION}</p>
        <div class="north-choices">
          {#each ['true', 'not-known'] as const as choice (choice)}
            <button class="sk-btn" aria-pressed={deedNorthOf(sketch.options) === choice} onclick={() => void ui.setDeedNorth(sketch.id, choice)}>{DEED_NORTH_LABELS[choice]}</button>
          {/each}
        </div>
      </div>
    {/if}
  {/if}

  {#if closure.length > 0}
    <h3>Does it close</h3>
    {#each closure as line (line)}<p class="line">{line}</p>{/each}
  {/if}

  {#if area.length > 0}
    <h3>Area</h3>
    {#each area as line (line)}<p class="line">{line}</p>{/each}
  {/if}

  <h3>Placed</h3>
  {#each placedHowText(sketch, name) as line (line)}<p class="line">{line}</p>{/each}

  <h3>What was typed</h3>
  {#if src.kind === 'description'}
    <ol class="calls">
      {#each src.ties as c, i (`t${i}`)}
        {@const p = callPlainText(c)}
        <li class="tie"><span>{p.direction}</span><strong>{p.distance}</strong><em>leads to the start</em></li>
      {/each}
      {#each src.calls as c, i (`c${i}`)}
        {@const p = callPlainText(c)}
        <li><span>{p.direction}</span><strong>{p.distance}</strong></li>
      {/each}
    </ol>
  {:else}
    {#each typed as line (line)}<p class="line">{line}</p>{/each}
  {/if}
  {#if src.kind !== 'aliquot'}
    <div class="drawing"><FigureDiagram source={src} figure={sketch.options.figure} selected={pl?.anchor.corner ?? null} marked={pl?.second ? [pl.second.corner] : []} height={130} /></div>
  {:else}
    <p class="sk-muted gapped">{ALIQUOT_TEXT}</p>
  {/if}

  {#if placed}
    <h3>On the map</h3>
    <ul class="key">
      <li><SketchSwatch kind="outline" /><span>The sketch's lines: two cyan lines with the ground between them</span></li>
      <li><SketchSwatch kind="county" /><span>Where it lies on a county property line, that line shows between them</span></li>
      <li><SketchSwatch kind="corner" /><span>A corner of the sketch</span></li>
      {#each roles as r (r)}<li><SketchSwatch kind={r === 'aim' ? 'aim' : 'mark'} /><span>{MARK_ROLE_TEXT[r]}</span></li>{/each}
      {#if placed.gap}<li><SketchSwatch kind="gap" /><span>The gap: where the last line ends short of the start</span></li>{/if}
      {#if placed.tieLine}<li><SketchSwatch kind="tie" /><span>From where it commences to the point of beginning</span></li>{/if}
      <li><SketchSwatch kind="label" /><span>A side's length from what you typed</span></li>
    </ul>
  {/if}
</div>

<style>
  .north-choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 6px;
  }

  .north-choices button[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-text);
  }

  .kind {
    margin: 12px 0 4px;
    font-weight: 700;
    color: var(--text-muted);
  }

  .gapped {
    margin-top: 6px;
  }

  .acts {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
    margin-top: 12px;
  }

  .acts button {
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
    font-size: 0.78rem;
    font-weight: 700;
    line-height: 1.1;
    cursor: pointer;
  }

  .acts button[aria-pressed='true'] {
    background: var(--accent);
    color: var(--accent-text);
  }

  .acts button.del {
    color: #8a1d12;
  }

  .acts button:disabled {
    opacity: 0.4;
  }

  .line + .line {
    margin-top: 6px;
  }

  .calls {
    margin: 0;
    padding-left: 26px;
  }

  .calls li {
    padding: 2px 0;
  }

  .calls li span {
    margin-right: 10px;
  }

  .calls li em {
    display: block;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  .drawing {
    margin-top: 10px;
  }

  .key {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .key li {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 34px;
    font-size: 0.9rem;
    color: var(--text-muted);
  }
</style>
