<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A lot from its sizes: a rectangle ("66 by 132"), or four sides and the
  angle at the front left corner. Seen from the street: the user says which
  front corner he will stand on, and whether the front line's direction is
  pointed out on the ground (the usual way outdoors) or typed as a bearing.
  A drawing of the lot, with its corners numbered, follows the sizes.
-->
<script lang="ts">
  import { readFeet, shapeFromForm, type ShapeField } from '../../sketch/sketch-forms';
  import Icon from '../Icon.svelte';
  import FigureDiagram from './FigureDiagram.svelte';
  import SketchNotice from './SketchNotice.svelte';
  import type { SketchUi } from './sketch-ui.svelte';

  interface Props {
    ui: SketchUi;
  }

  let { ui }: Props = $props();

  const f = $derived(ui.shape);
  const err = (k: ShapeField) => ui.shapeErrors[k];
  /** The figure so far, for the drawing: once the sizes read. */
  const preview = $derived.by(() => {
    const got = shapeFromForm({ ...f, direction: 'ground' });
    return got.ok ? got.source : null;
  });
  const typing = (k: ShapeField) => () => {
    if (ui.shapeErrors[k]) ui.shapeErrors = { ...ui.shapeErrors, [k]: undefined };
  };
  const feetNote = (v: string) => (v.trim() && readFeet(v) === null ? 'Type a length in feet, such as 66 or 132.5.' : '');
</script>

{#snippet feet(label: string, key: 'frontage' | 'depth' | 'front' | 'right' | 'back' | 'left')}
  <label class="sk-field" class:bad={!!err(key)}>
    <span>{label}</span>
    <input type="text" inputmode="decimal" autocomplete="off" bind:value={ui.shape[key]} oninput={typing(key)} placeholder="feet" />
    {#if err(key) || feetNote(f[key])}<p class="sk-error">{err(key) || feetNote(f[key])}</p>{/if}
  </label>
{/snippet}

<div class="form">
  <SketchNotice short />

  <label class="sk-field">
    <span>Name</span>
    <input type="text" bind:value={ui.name} placeholder="Such as 214 N Main St" autocomplete="off" autocapitalize="words" />
  </label>

  <h3>The lot</h3>
  <div class="sk-seg" role="group" aria-label="Shape">
    <button aria-pressed={f.shape === 'rectangle'} onclick={() => (ui.shape.shape = 'rectangle')}>Rectangle</button>
    <button aria-pressed={f.shape === 'four-sided'} onclick={() => (ui.shape.shape = 'four-sided')}>Four sides of their own</button>
  </div>

  {#if f.shape === 'rectangle'}
    <div class="sk-pair">
      {@render feet('Frontage', 'frontage')}
      {@render feet('Depth', 'depth')}
    </div>
  {:else}
    <div class="sk-pair">
      {@render feet('Front', 'front')}
      {@render feet('Back', 'back')}
      {@render feet('Left side', 'left')}
      {@render feet('Right side', 'right')}
    </div>
    <label class="sk-field" class:bad={!!err('angle')}>
      <span>Angle inside the front left corner</span>
      <input type="text" inputmode="decimal" autocomplete="off" bind:value={ui.shape.angle} oninput={typing('angle')} placeholder="degrees; a square corner is 90" />
      {#if err('angle')}<p class="sk-error">{err('angle')}</p>{/if}
    </label>
    {#if err('shape')}<p class="sk-problem"><Icon name="caution" size={20} /><span>{err('shape')}</span></p>{/if}
  {/if}

  <h3>Where you will stand</h3>
  <p class="sk-muted">Facing the lot from the street, which front corner will you stand on?</p>
  <div class="sk-seg" role="group" aria-label="The corner you will stand on">
    <button aria-pressed={f.start === 'front-left'} onclick={() => (ui.shape.start = 'front-left')}>Front left</button>
    <button aria-pressed={f.start === 'front-right'} onclick={() => (ui.shape.start = 'front-right')}>Front right</button>
  </div>
  {#if preview}
    <div class="drawing"><FigureDiagram source={preview} selected={0} height={130} /></div>
    <p class="sk-muted center">Seen from the street. You stand on corner 1.</p>
  {/if}

  <h3>Which way the front line runs</h3>
  <div class="sk-seg" role="group" aria-label="The front line's direction">
    <button aria-pressed={f.direction === 'ground'} onclick={() => (ui.shape.direction = 'ground')}>Point it out on the map</button>
    <button aria-pressed={f.direction === 'typed'} onclick={() => (ui.shape.direction = 'typed')}>Type its bearing</button>
  </div>
  {#if f.direction === 'ground'}
    <p class="sk-muted note">After you mark your corner, you point along the front line: at a spot on the map, or at a spot you walk to. A second corner, if you find one, sets it better.</p>
  {:else}
    <label class="sk-field" class:bad={!!err('bearing')}>
      <span>Bearing of the front line, from the front left corner to the front right</span>
      <input type="text" autocomplete="off" autocapitalize="characters" bind:value={ui.shape.bearing} oninput={typing('bearing')} placeholder="Such as N 89°30' E, or 90" />
      {#if err('bearing')}<p class="sk-error">{err('bearing')}</p>{/if}
    </label>
  {/if}

  <div class="sk-actions">
    <button class="sk-btn primary" onclick={() => ui.placeFromForm()}><Icon name="place" />Place it on the map</button>
    <button class="sk-btn" onclick={() => void ui.saveForLater()}>Save for later</button>
  </div>
</div>

<style>
  .drawing {
    margin-top: 10px;
  }

  .center {
    text-align: center;
  }

  .note {
    margin-top: 8px;
  }

  .form > :global(.sk-notice:first-child) {
    margin-bottom: 4px;
  }
</style>
