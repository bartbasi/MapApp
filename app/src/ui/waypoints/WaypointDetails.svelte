<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A waypoint's own panel, opened from the list or by tapping its pin. From
  the top: its photo (a tap shows it larger), what it is, how far it is from
  the phone, the three actions, its notes, the wind (where the platform can
  ask for a forecast), then where it is: the coordinates, how accurate they
  are and where they came from, and the day it was added.
-->
<script lang="ts">
  import type { Waypoint } from '../../waypoints/waypoint';
  import { typeText } from '../../waypoints/waypoint-text';
  import Icon from '../Icon.svelte';
  import StoredPhoto from './StoredPhoto.svelte';
  import WaypointPin from './WaypointPin.svelte';
  import type { WaypointsUi } from './waypoints-ui.svelte';
  import { NOT_KEPT_TEXT, accuracyLine, coordinatesText, datesText, deleteQuestion, fromPhoneText, sourceText, type PhoneAt } from './waypoint-words';
  import { displayName } from '../../waypoints/waypoint-text';
  import WindSection from '../wind/WindSection.svelte';
  import type { WindUi } from '../wind/wind-ui.svelte';

  interface Props {
    ui: WaypointsUi;
    w: Waypoint;
    phone: PhoneAt | null;
    /** The wind forecast and good winds; null where the platform cannot ask for a forecast. */
    wind: WindUi | null;
  }

  let { ui, w, phone, wind }: Props = $props();

  /** A question opened in place is brought into view, so its buttons are not below the fold. */
  function inView(el: HTMLElement) {
    requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  const name = $derived(displayName(w));
  const what = $derived(typeText(w) || 'Other');
  const accuracy = $derived(accuracyLine(w.at.accuracyM));
</script>

<div class="details">
  {#if w.photo}
    <StoredPhoto store={ui.photoStore()} id={w.photo.id} width={w.photo.width} height={w.photo.height} alt={`Photo of ${name}`} onOpen={() => ui.showPhoto('view')} />
  {/if}

  <div class="what">
    <WaypointPin type={w.type} color={w.color} size={44} />
    <div>
      <p class="sk-lead">{what}</p>
      {#if phone}<p class="far">{fromPhoneText(phone, w.at)}</p>{/if}
    </div>
  </div>
  {#if !ui.view.shown}<p class="sk-muted gapped">Waypoints are hidden on the map. This one shows while its panel is open. Turn them on in Layers.</p>{/if}
  {#if !ui.keeps}<p class="sk-muted gapped">{NOT_KEPT_TEXT}</p>{/if}

  {#if ui.confirmDelete === w.id}
    <div class="sk-ask" use:inView role="group" aria-label={`Delete ${name}`}>
      <strong>{deleteQuestion(name)}</strong>
      <p class="sk-muted">{w.photo ? 'Its photo is deleted too.' : 'This cannot be undone.'}</p>
      <div class="sk-actions">
        <button class="sk-btn danger solid" onclick={() => void ui.remove(w.id)}><Icon name="trash" />Delete</button>
        <button class="sk-btn plain" onclick={() => (ui.confirmDelete = null)}>Keep it</button>
      </div>
    </div>
  {:else}
    <div class="acts">
      <button onclick={() => ui.edit(w.id)}><Icon name="edit" /><span>Edit</span></button>
      <button onclick={() => ui.showOnMap(w.id)}><Icon name="show-area" /><span>Show on the map</span></button>
      <button class="del" onclick={() => (ui.confirmDelete = w.id)}><Icon name="trash" /><span>Delete</span></button>
    </div>
  {/if}
  {#if ui.flash}<p class="sk-good" role="status"><Icon name="check" size={20} /><span>{ui.flash}</span></p>{/if}
  {#if ui.storeProblem}<p class="sk-problem"><Icon name="caution" size={20} /><span>{ui.storeProblem}</span></p>{/if}

  {#if w.notes}
    <h3>Notes</h3>
    <p class="notes">{w.notes}</p>
  {/if}

  {#if wind}<WindSection {wind} {w} />{/if}

  <h3>Where it is</h3>
  <p class="coords">{coordinatesText(w.at)}</p>
  {#if accuracy}<p class="line">{accuracy}</p>{/if}
  <p class="line">{sourceText(w.at)}</p>
  <p class="line sk-muted">{datesText(w.createdAt, w.updatedAt)}</p>
</div>

<style>
  .what {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 12px;
  }

  .details > .what:first-child {
    margin-top: 0;
  }

  .far {
    margin-top: 2px;
    color: var(--text-muted);
  }

  .gapped {
    margin-top: 8px;
  }

  .acts {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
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
    font-size: 0.82rem;
    font-weight: 700;
    line-height: 1.1;
    cursor: pointer;
  }

  .acts button.del {
    color: #8a1d12;
  }

  .notes {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    line-height: 1.4;
  }

  .coords {
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    user-select: text;
  }

  .line {
    margin-top: 4px;
  }
</style>
