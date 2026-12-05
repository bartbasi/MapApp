<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  An hour's rating for the spot: the word, a mark (a tick for Good, a cross
  for Poor, a dash for Not rated) and a colour, so it reads without colour.
-->
<script lang="ts">
  import type { WindRating } from '../../wind/rating';

  interface Props {
    rating: WindRating;
    label: string;
  }

  let { rating, label }: Props = $props();
</script>

<span class="mark {rating}">
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    {#if rating === 'good'}
      <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    {:else if rating === 'poor'}
      <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
    {:else}
      <path d="M4 8h8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
    {/if}
  </svg>
  {label}
</span>

<style>
  .mark {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px 3px 6px;
    border-radius: 999px;
    font-size: 0.88rem;
    font-weight: 800;
    white-space: nowrap;
    border: 1.5px solid currentColor;
  }

  .good {
    background: #e2f1e5;
    color: #14401d;
  }

  .poor {
    background: #fbe6e2;
    color: #7a1c12;
  }

  .unknown {
    background: var(--surface-alt);
    color: var(--text-muted);
  }
</style>
