<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  What a file the user picked would do, before anything is stored: how many
  waypoints are new, would be updated, are already here or are newer here,
  what was left out or cut, and how many tracks the file holds. Nothing is
  kept until the user says so. An import never deletes anything (D45).
-->
<script lang="ts">
  import Icon from '../Icon.svelte';
  import type { ImportReview } from './waypoints-ui.svelte';
  import type { WaypointsUi } from './waypoints-ui.svelte';
  import { importButtonText, importLines } from './waypoint-words';

  interface Props {
    ui: WaypointsUi;
    review: ImportReview;
  }

  let { ui, review }: Props = $props();

  const lines = $derived(importLines(review));
  const trackAdds = $derived(review.tracksPlan?.add.length ?? 0);
  const changes = $derived(review.plan.add.length + review.plan.update.length + trackAdds);
  const what = $derived(review.tracksPlan ? 'your waypoints and tracks' : 'your waypoints');
</script>

<div class="review">
  <p class="file"><Icon name="file-open" size={20} /><span>{review.fileName}</span></p>
  <p class="sk-lead">{changes > 0 ? `Reading this file would change ${what} like this.` : `This file would not change ${what}.`}</p>
  <ul class="sk-lines lines">
    {#each lines as line (line)}<li>{line}</li>{/each}
  </ul>
  {#if changes > 0}
    <p class="sk-muted note">Nothing is kept until you say so. Reading a file never deletes a waypoint{review.tracksPlan ? ', and never deletes or changes a track' : ''}.</p>
    <div class="sk-actions">
      <button class="sk-btn primary" disabled={ui.fileBusy} onclick={() => void ui.confirmImport()}><Icon name="check" />{importButtonText(review.plan, trackAdds)}</button>
      <button class="sk-btn plain" disabled={ui.fileBusy} onclick={() => ui.cancelImport()}>Cancel</button>
    </div>
  {:else}
    <div class="sk-actions">
      <button class="sk-btn primary" onclick={() => ui.cancelImport()}>Back to the list</button>
    </div>
  {/if}
</div>

<style>
  .file {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    color: var(--text-muted);
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .lines {
    margin-top: 10px;
    padding-left: 18px;
    list-style: disc;
    line-height: 1.4;
  }

  .note {
    margin-top: 10px;
  }
</style>
