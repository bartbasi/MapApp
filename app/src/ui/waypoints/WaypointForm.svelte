<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The form for a new waypoint or a saved one: name, type, the user's own word
  for Other, color, notes, photo and position. Save and Cancel stay at the
  foot of the panel, whatever the scroll. The rules between the fields are in
  waypoint-form.ts; a field near or over its limit says so under it, and a
  form over a limit cannot be saved, so nothing is cut without the user
  seeing it.
-->
<script lang="ts">
  import { WAYPOINT_COLORS, WAYPOINT_TYPES } from '../../waypoints/waypoint';
  import { TYPE_LABEL } from '../../waypoints/waypoint-text';
  import Icon from '../Icon.svelte';
  import StoredPhoto from './StoredPhoto.svelte';
  import WaypointPin from './WaypointPin.svelte';
  import { fieldNote, formFits } from './waypoint-form';
  import type { WaypointsUi } from './waypoints-ui.svelte';
  import { PHOTOS_NOT_KEPT_TEXT, accuracyLine, coordinatesText, sourceText } from './waypoint-words';
  import { pinFill } from '../../waypoints/waypoint-features';

  interface Props {
    ui: WaypointsUi;
  }

  let { ui }: Props = $props();

  const d = $derived(ui.draft!);
  const nameNote = $derived(fieldNote('name', ui.form.name));
  const wordNote = $derived(fieldNote('customType', ui.form.customType));
  const notesNote = $derived(fieldNote('notes', ui.form.notes));
  const fits = $derived(formFits(ui.form));
  const accuracy = $derived(accuracyLine(d.at.accuracyM));

  let camera: HTMLInputElement | undefined = $state();
  let gallery: HTMLInputElement | undefined = $state();

  function picked(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (file) void ui.addPhoto(file);
  }

  const COLOR_NAME: Record<string, string> = { red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', blue: 'Blue', purple: 'Purple', pink: 'Pink', white: 'White' };
</script>

<div class="form">
  {#if ui.saveProblem}<p class="sk-problem first" role="alert"><Icon name="caution" size={20} /><span>{ui.saveProblem}</span></p>{/if}

  <label class="sk-field" class:bad={nameNote?.over}>
    <span>Name <em>(you can leave it empty)</em></span>
    <input type="text" bind:value={ui.form.name} autocomplete="off" enterkeyhint="done" placeholder={TYPE_LABEL[ui.form.type]} />
    {#if nameNote}<p class:sk-error={nameNote.over} class="count">{nameNote.text}</p>{/if}
  </label>

  <h3>What it is</h3>
  <div class="types" role="radiogroup" aria-label="What it is">
    {#each WAYPOINT_TYPES as t (t)}
      <button role="radio" aria-checked={ui.form.type === t} onclick={() => ui.setType(t)}>
        <WaypointPin type={t} color={ui.form.type === t ? ui.form.color : 'white'} size={30} />
        <span>{TYPE_LABEL[t]}</span>
      </button>
    {/each}
  </div>
  {#if ui.form.type === 'custom'}
    <label class="sk-field" class:bad={wordNote?.over}>
      <span>Your word for it</span>
      <input type="text" bind:value={ui.form.customType} autocomplete="off" enterkeyhint="done" placeholder="Such as well head or gate" />
      {#if wordNote}<p class:sk-error={wordNote.over} class="count">{wordNote.text}</p>{/if}
    </label>
  {/if}

  <h3>Color</h3>
  <div class="colors" role="radiogroup" aria-label="Color">
    {#each WAYPOINT_COLORS as c (c)}
      <button role="radio" aria-checked={ui.form.color === c} aria-label={COLOR_NAME[c]} onclick={() => ui.setColor(c)}>
        <span class="swatch" style:background={pinFill(c)}></span>
      </button>
    {/each}
  </div>

  <label class="sk-field" class:bad={notesNote?.over}>
    <span>Notes</span>
    <textarea bind:value={ui.form.notes} rows="4" placeholder="Such as what the marker is, or how to find it"></textarea>
    {#if notesNote}<p class:sk-error={notesNote.over} class="count">{notesNote.text}</p>{/if}
  </label>

  <h3>Photo</h3>
  {#if !ui.photosKeep}<p class="sk-muted">{PHOTOS_NOT_KEPT_TEXT}</p>{/if}
  {#if d.photo}
    <div class="photo">
      <StoredPhoto store={ui.photoStore()} id={d.photo.id} width={d.photo.width} height={d.photo.height} alt="The waypoint's photo" onOpen={() => ui.showPhoto('edit')} />
    </div>
  {/if}
  {#if ui.photoBusy}<p class="sk-muted busy" role="status">Preparing the photo.</p>{/if}
  {#if ui.photoProblem}<p class="sk-problem" role="alert"><Icon name="caution" size={20} /><span>{ui.photoProblem}</span></p>{/if}
  <div class="two">
    <button class="sk-btn" disabled={ui.photoBusy} onclick={() => camera?.click()}><Icon name="camera" />Take a photo</button>
    <button class="sk-btn" disabled={ui.photoBusy} onclick={() => gallery?.click()}><Icon name="photo" />Choose a photo</button>
  </div>
  {#if d.photo}
    <button class="sk-btn plain wide remove" disabled={ui.photoBusy} onclick={() => ui.removePhoto()}><Icon name="trash" />Remove the photo</button>
  {/if}
  <input class="hidden" type="file" accept="image/*" capture="environment" bind:this={camera} onchange={picked} tabindex="-1" aria-hidden="true" />
  <input class="hidden" type="file" accept="image/*" bind:this={gallery} onchange={picked} tabindex="-1" aria-hidden="true" />

  <h3>Position</h3>
  <p class="coords">{coordinatesText(d.at)}</p>
  {#if accuracy}<p class="line">{accuracy}</p>{/if}
  <p class="line sk-muted">{sourceText(d.at)}</p>
  <p class="line move-label">Move it to</p>
  <div class="two">
    <button class="sk-btn" onclick={() => ui.startMove('gps')}><Icon name="standing" />Where I stand</button>
    <button class="sk-btn" onclick={() => ui.startMove('map')}><Icon name="mark-map" />On the map</button>
  </div>

  <div class="foot">
    {#if !fits}<p class="sk-error why">Shorten the text marked in red to save.</p>{/if}
    <div class="two">
      <button class="sk-btn primary" disabled={!fits || ui.saving || ui.photoBusy} onclick={() => void ui.save()}><Icon name="check" />{ui.saving ? 'Saving' : 'Save'}</button>
      <button class="sk-btn plain" disabled={ui.saving} onclick={() => ui.discard()}>Cancel</button>
    </div>
  </div>
</div>

<style>
  .first {
    margin: 0 0 4px;
  }

  .sk-field:first-of-type {
    margin-top: 0;
  }

  em {
    font-style: normal;
    font-weight: 400;
    color: var(--text-muted);
  }

  .count {
    margin-top: 4px;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .types {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }

  .types button {
    min-height: 52px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 8px;
    border: 2px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-weight: 600;
    font-size: 0.95rem;
    line-height: 1.15;
    text-align: left;
    cursor: pointer;
  }

  .types button[aria-checked='true'] {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
    font-weight: 800;
  }

  .colors {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 4px;
  }

  .colors button {
    min-height: 48px;
    display: grid;
    place-items: center;
    padding: 0;
    border: 2px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    cursor: pointer;
  }

  .colors button[aria-checked='true'] {
    border-color: var(--accent);
    background: var(--surface-alt);
  }

  .swatch {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 2.5px solid #ffffff;
    box-shadow: 0 0 0 1.5px #14130f;
  }

  .photo {
    margin-bottom: 8px;
  }

  .busy {
    margin-bottom: 6px;
  }

  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 8px;
  }

  .two .sk-btn {
    padding: 0 8px;
    font-size: 0.98rem;
  }

  .remove {
    margin-top: 8px;
  }

  .coords {
    font-variant-numeric: tabular-nums;
    font-weight: 700;
  }

  .line {
    margin-top: 4px;
  }

  .move-label {
    margin-top: 10px;
    font-weight: 700;
  }

  /* Save and Cancel stay in view at the foot of the panel. */
  .foot {
    position: sticky;
    bottom: calc(-20px - var(--inset-bottom));
    z-index: 2;
    margin: 16px -16px calc(-20px - var(--inset-bottom));
    padding: 2px 16px calc(12px + var(--inset-bottom));
    background: var(--surface);
    border-top: 1px solid var(--line);
    box-shadow: 0 -4px 10px rgba(0, 0, 0, 0.08);
  }

  .why {
    margin-top: 8px;
    color: #8a1d12;
    font-weight: 600;
  }

  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }
</style>
