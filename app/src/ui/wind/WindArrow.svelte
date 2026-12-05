<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  An arrow that points the way the wind blows TO, with north at the top of
  the screen. A wind from the north-west draws an arrow toward the bottom
  right. With no direction known, a small dash.
-->
<script lang="ts">
  interface Props {
    /** Where the wind blows to, degrees clockwise from north; null when not known. */
    toDeg: number | null;
    size?: number;
    label?: string;
  }

  let { toDeg, size = 24, label = '' }: Props = $props();
</script>

<svg class="arrow" viewBox="0 0 24 24" width={size} height={size} role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : 'true'}>
  {#if toDeg === null}
    <path d="M7 12h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
  {:else}
    <g transform={`rotate(${toDeg.toFixed(0)} 12 12)`}>
      <path d="M12 2.5 18 10h-4v11.5h-4V10H6z" fill="currentColor" />
    </g>
  {/if}
</svg>

<style>
  .arrow {
    flex: none;
    display: block;
  }
</style>
