<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The track being recorded, on the map while the Tracks panel is closed, and
  at the top of the Tracks list: what the recorder is doing, a running clock
  of the time recorded (pauses left out), the distance so far, Pause or Go
  on, and Stop, which asks first. Where another tool's bar is under the map,
  or the map is short, it is a small chip that opens the Tracks panel.
-->
<script lang="ts">
  import { clockText, problemText, statusText } from '../../tracks/track-text';
  import Icon from '../Icon.svelte';
  import { STOP_EXPLAIN, STOP_QUESTION, trackDistanceShort } from './track-words';
  import type { TracksUi } from './tracks-ui.svelte';

  interface Props {
    ui: TracksUi;
    /** A small chip instead of the bar. */
    compact?: boolean;
    /** Inside the Tracks panel: no button to open it. */
    inPanel?: boolean;
    /** Opens the Tracks panel. */
    onOpen?: () => void;
  }

  let { ui, compact = false, inPanel = false, onOpen }: Props = $props();

  const id = $derived(ui.activeId);
  const stats = $derived(id ? ui.statsOf(id) : null);
  const recording = $derived(ui.status.state === 'recording');
  const clock = $derived(clockText(stats?.durationMs ?? 0));
  const distance = $derived(trackDistanceShort(stats?.distanceM ?? 0));
  const problem = $derived(ui.status.problem);
</script>

{#if id}
  {#if compact}
    <button class="track-chip" class:paused={!recording} onclick={() => onOpen?.()} aria-label={`${statusText(ui.status)}, ${clock}, ${distance}. Open Tracks.`}>
      <span class="dot" aria-hidden="true"></span>
      <span class="clock">{clock}</span>
      <span class="dist">{distance}</span>
      {#if problem}<Icon name="caution" size={18} />{/if}
    </button>
  {:else}
    <div class="track-bar" class:paused={!recording} class:in-panel={inPanel} role="region" aria-label="The track being recorded">
      <div class="head">
        <span class="dot" aria-hidden="true"></span>
        <strong class="state">{statusText(ui.status)}</strong>
        <span class="figures"><span class="clock">{clock}</span><span class="dist">{distance}</span></span>
      </div>
      {#if problem}<p class="prob"><Icon name="caution" size={18} /><span>{problemText(problem)}</span></p>{/if}
      {#if ui.confirmStop}
        <div class="ask" role="group" aria-label={STOP_QUESTION}>
          <p><strong>{STOP_QUESTION}</strong> {STOP_EXPLAIN}</p>
          <div class="acts">
            <button class="btn stop" disabled={ui.busy} onclick={() => void ui.stop()}><Icon name="stop" size={20} />Stop</button>
            <button class="btn" onclick={() => (ui.confirmStop = false)}>Keep recording</button>
          </div>
        </div>
      {:else}
        <div class="acts" class:three={!inPanel}>
          {#if recording}
            <button class="btn" disabled={ui.busy} onclick={() => void ui.pause()}><Icon name="pause" size={20} />Pause</button>
          {:else}
            <button class="btn go" disabled={ui.busy} onclick={() => void ui.resume()}><Icon name="resume" size={20} />Go on</button>
          {/if}
          <button class="btn stop" disabled={ui.busy} onclick={() => (ui.confirmStop = true)}><Icon name="stop" size={20} />Stop</button>
          {#if !inPanel}
            <button class="btn" onclick={() => onOpen?.()} aria-label="Open Tracks"><Icon name="track" size={20} />Tracks</button>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
{/if}

<style>
  .track-bar {
    padding: 8px 10px 10px;
    border-radius: var(--radius);
    border-left: 5px solid #c0261b;
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .track-bar.in-panel {
    box-shadow: none;
    border: 2px solid var(--line-strong);
    border-left: 5px solid #c0261b;
  }

  .track-bar.paused {
    border-left-color: #6b6f75;
  }

  .head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
  }

  .dot {
    flex: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #c0261b;
    box-shadow: 0 0 0 3px rgba(192, 38, 27, 0.25);
  }

  .paused .dot {
    background: #6b6f75;
    box-shadow: none;
  }

  .state {
    flex: 1;
    min-width: 0;
    font-size: 1rem;
    line-height: 1.2;
  }

  .figures {
    display: flex;
    gap: 10px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    white-space: nowrap;
  }

  .prob {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    margin-top: 6px;
    color: #7a1c12;
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .ask p {
    margin-top: 6px;
    line-height: 1.3;
  }

  .acts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    margin-top: 8px;
  }

  .acts.three {
    grid-template-columns: 1fr 1fr 1fr;
  }

  .btn {
    min-height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 0 6px;
    border: 2px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-weight: 700;
    font-size: 0.95rem;
    cursor: pointer;
  }

  .btn:disabled {
    opacity: 0.6;
  }

  .btn.go {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-text);
  }

  .btn.stop {
    color: #8a1d12;
  }

  .track-chip {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 12px;
    border: 0;
    border-radius: 22px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
    font: inherit;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }
</style>
