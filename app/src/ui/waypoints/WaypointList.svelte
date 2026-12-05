<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The waypoints, newest first: each row the pin in its color with its
  type's picture, the name it is shown by, what it is when the name says
  something else, and how far it is from the phone while the position is on.
  A row opens the waypoint's panel and moves the map to it. A stored
  waypoint this version cannot read is listed last with Delete only.
  At the top, the two ways to add one; at the foot, saving them all to a
  file and reading a file in.
-->
<script lang="ts">
  import { typeText, displayName } from '../../waypoints/waypoint-text';
  import Icon from '../Icon.svelte';
  import WaypointPin from './WaypointPin.svelte';
  import type { WaypointsUi } from './waypoints-ui.svelte';
  import { itemsText } from '../tracks/track-words';
  import { EMPTY_TEXT, EXPORT_NOTE, EXPORT_TRACKS_NOTE, LONG_PRESS_HINT, NOT_KEPT_TEXT, PHOTOS_NOT_KEPT_TEXT, deleteQuestion, rowDistanceText, type PhoneAt } from './waypoint-words';

  interface Props {
    ui: WaypointsUi;
    phone: PhoneAt | null;
  }

  let { ui, phone }: Props = $props();

  let exportOpen = $state(false);
  let fileInput: HTMLInputElement | undefined = $state();

  /** A question opened in place is brought into view, so its buttons are not below the fold. */
  function inView(el: HTMLElement) {
    requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  function picked(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    // Cleared, so picking the same file again is seen as a new pick.
    e.currentTarget.value = '';
    if (file) void ui.readFile(file);
  }

  const readable = $derived(ui.waypoints.length);
  const tracks = $derived(ui.trackCount);
</script>

<div class="list">
  {#if !ui.keeps}
    <p class="sk-problem first"><Icon name="caution" size={20} /><span>{NOT_KEPT_TEXT}</span></p>
  {:else if !ui.photosKeep}
    <p class="sk-problem first"><Icon name="caution" size={20} /><span>{PHOTOS_NOT_KEPT_TEXT}</span></p>
  {/if}
  {#if ui.storeProblem}
    <p class="sk-problem"><Icon name="caution" size={20} /><span>{ui.storeProblem}</span></p>
  {/if}
  {#if ui.flash}<p class="sk-good" role="status"><Icon name="check" size={20} /><span>{ui.flash}</span></p>{/if}

  <p class="sk-lead add">Add a waypoint</p>
  <div class="two">
    <button class="sk-btn primary" onclick={() => ui.startNew('gps')}><Icon name="standing" />Where I stand</button>
    <button class="sk-btn" onclick={() => ui.startNew('map')}><Icon name="mark-map" />On the map</button>
  </div>

  {#if ui.loaded && ui.entries.length === 0}
    <p class="empty">{EMPTY_TEXT}</p>
  {/if}
  <p class="sk-muted hint">{LONG_PRESS_HINT}</p>

  {#if ui.entries.length > 0}
    <ul class="rows" aria-label="Your waypoints">
      {#each ui.entries as e (e.id)}
        <li>
          {#if e.ok}
            {@const w = e.waypoint}
            {@const name = displayName(w)}
            {@const what = typeText(w)}
            <button class="head" onclick={() => ui.openFromList(w.id)}>
              <WaypointPin type={w.type} color={w.color} size={40} />
              <span class="text">
                <strong>{name}</strong>
                {#if what && what !== name}<span class="sub">{what}</span>{/if}
                {#if phone}<span class="sub">{rowDistanceText(phone, w.at)}</span>{/if}
              </span>
              <Icon name="chevron" />
            </button>
          {:else}
            <div class="head bad">
              <Icon name="caution" />
              <span class="text">
                <strong>A waypoint that cannot be read</strong>
                <span class="sub">It was saved in a form this version of the app cannot read. It can only be deleted.</span>
              </span>
            </div>
            {#if ui.confirmDelete === e.id}
              <div class="sk-ask" use:inView role="group" aria-label="Delete the waypoint that cannot be read">
                <strong>{deleteQuestion('this waypoint')}</strong>
                <div class="sk-actions">
                  <button class="sk-btn danger solid" onclick={() => void ui.remove(e.id)}><Icon name="trash" />Delete</button>
                  <button class="sk-btn plain" onclick={() => (ui.confirmDelete = null)}>Keep it</button>
                </div>
              </div>
            {:else}
              <button class="sk-btn danger del" onclick={() => (ui.confirmDelete = e.id)}><Icon name="trash" />Delete</button>
            {/if}
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  <h3>Files</h3>
  {#if ui.fileProblem}<p class="sk-problem"><Icon name="caution" size={20} /><span>{ui.fileProblem}</span></p>{/if}
  {#if ui.fileSaver && (readable > 0 || tracks > 0)}
    <button class="sk-btn plain wide" aria-expanded={exportOpen} onclick={() => (exportOpen = !exportOpen)} disabled={ui.fileBusy}>
      <Icon name="file-save" />Save to a file
    </button>
    {#if exportOpen}
      <div class="export" use:inView>
        <p class="sk-muted">Your {itemsText(readable, tracks)}, in one file of the kind you pick. {readable > 0 ? EXPORT_NOTE : ''}{tracks > 0 ? ` ${EXPORT_TRACKS_NOTE}` : ''}</p>
        <div class="two">
          <button class="sk-btn" disabled={ui.fileBusy} onclick={() => void ui.exportTo('gpx')}>GPX file</button>
          <button class="sk-btn" disabled={ui.fileBusy} onclick={() => void ui.exportTo('geojson')}>GeoJSON file</button>
        </div>
        <p class="sk-muted note">GPX is read by most GPS programs. GeoJSON is read by most mapping programs.</p>
      </div>
    {/if}
  {/if}
  {#if ui.fileNote?.saved}<p class="sk-good" role="status"><Icon name="check" size={20} /><span>{ui.fileNote.text}</span></p>
  {:else if ui.fileNote}<p class="sk-note" role="status"><Icon name="info" size={20} /><span>{ui.fileNote.text}</span></p>{/if}
  <button class="sk-btn plain wide read" disabled={ui.fileBusy} onclick={() => fileInput?.click()}><Icon name="file-open" />Read from a file</button>
  <p class="sk-muted note">A GPX or GeoJSON file from this app or another program{ui.trackFiles ? ', with waypoints, tracks or both' : ''}. You see what it would add before anything is kept.</p>
  <!-- Any file: Android has no file type for GPX, so a filter would hide GPX files. -->
  <input class="hidden" type="file" bind:this={fileInput} onchange={picked} tabindex="-1" aria-hidden="true" />
</div>

<style>
  .first {
    margin: 0 0 10px;
  }

  .add {
    margin-top: 4px;
  }

  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 8px;
  }

  .two .sk-btn {
    padding: 0 8px;
  }

  .empty {
    margin-top: 12px;
    line-height: 1.4;
  }

  .hint {
    margin-top: 8px;
  }

  .rows {
    list-style: none;
    margin: 12px 0 0;
    padding: 0;
  }

  .rows > li {
    padding: 6px 0;
  }

  .rows > li + li {
    border-top: 1px solid var(--line);
  }

  .head {
    width: 100%;
    min-height: 60px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 4px 2px;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  .head.bad {
    cursor: default;
    color: #7a1c12;
  }

  .text {
    flex: 1;
    min-width: 0;
    line-height: 1.25;
  }

  .text strong {
    display: block;
    font-size: 1.08rem;
    overflow-wrap: anywhere;
  }

  .sub {
    display: block;
    margin-top: 2px;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .bad .sub {
    color: #7a1c12;
  }

  .del {
    margin: 4px 0 4px auto;
  }

  .export {
    margin-top: 8px;
  }

  .read {
    margin-top: 8px;
  }

  .note {
    margin-top: 6px;
  }

  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }
</style>
