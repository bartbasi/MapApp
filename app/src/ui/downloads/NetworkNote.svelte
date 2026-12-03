<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The connection, when it matters for downloads: offline (what still works)
  or on mobile data (a download uses the data plan only after a yes; the
  others wait for Wi-Fi). Nothing on Wi-Fi. A new offline answer is first
  said as "checking", until it has held a few seconds (network-note.ts).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { NetworkState } from '../../downloads/contract';
  import Icon from '../Icon.svelte';
  import { CHECKING_TEXT, OFFLINE_CONFIRM_MS, networkNoteKind } from './network-note';
  import { METERED_NOTE, METERED_NOTE_TITLE } from './text';

  interface Props {
    network: NetworkState;
  }

  let { network }: Props = $props();

  /** When the offline answer began, as this note saw it; null while online. */
  let offlineSince: number | null = null;
  let now = $state(Date.now());
  $effect(() => {
    if (network.online) {
      offlineSince = null;
      return;
    }
    untrack(() => {
      offlineSince ??= Date.now();
      now = Date.now();
    });
    const t = setTimeout(() => (now = Date.now()), OFFLINE_CONFIRM_MS + 50);
    return () => clearTimeout(t);
  });
  const kind = $derived.by(() => {
    // Read the clock first, so the note follows it even before the offline time is known.
    const t = now;
    return networkNoteKind(network, network.online || offlineSince === null ? 0 : t - offlineSince);
  });
</script>

{#if kind === 'checking'}
  <p class="checking" role="status">{CHECKING_TEXT}</p>
{:else if kind === 'offline'}
  <div class="note offline" role="status">
    <Icon name="offline" size={26} />
    <div>
      <p class="title">You are offline</p>
      <p>Maps already on this phone still work, and so does your position. Sizes and new downloads need a connection.</p>
    </div>
  </div>
{:else if kind === 'metered'}
  <div class="note metered" role="status">
    <Icon name="mobile-data" size={26} />
    <div>
      <p class="title">{METERED_NOTE_TITLE}</p>
      <p>{METERED_NOTE}</p>
    </div>
  </div>
{/if}

<style>
  .note {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    margin: 0 0 14px;
    padding: 12px 14px;
    border-radius: var(--radius);
    background: var(--surface-alt);
    border-left: 5px solid var(--line-strong);
  }

  .checking {
    margin: 0 0 14px;
    font-size: 0.95rem;
    color: var(--text-muted);
  }

  .note.metered {
    border-left-color: #8a5a00;
    background: #fbf3e2;
  }

  p {
    margin: 0;
    font-size: 0.95rem;
  }

  .title {
    font-weight: 700;
    font-size: 1rem;
    margin-bottom: 2px;
  }
</style>
