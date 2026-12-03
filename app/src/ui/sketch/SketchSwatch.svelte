<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A piece of a sketch for the key in its panel, drawn with the map's own
  colours and sizes read from the palette (map/style/palette.ts
  sketchPalette), at the size the map draws them at zoom 17, so the key
  and the map agree.
-->
<script lang="ts">
  import { sketchPalette as k } from '../../map/style/palette';

  interface Props {
    kind: 'outline' | 'corner' | 'mark' | 'aim' | 'gap' | 'tie' | 'label' | 'county';
    size?: number;
  }

  let { kind, size = 36 }: Props = $props();

  /** The rail and gap widths at zoom 17. */
  const rail = k.railWidth.find(([z]) => z === 17)![1];
  const gap = k.gapWidth.find(([z]) => z === 17)![1];
  const off = (gap + rail) / 2;
</script>

<svg width={size} height={Math.round((size * 24) / 36)} viewBox="0 0 36 24" aria-hidden="true">
  <rect x="0.5" y="0.5" width="35" height="23" rx="4" fill="#e9e5d8" />
  {#if kind === 'outline'}
    {#each [-off, off] as dy (dy)}
      <path d={`M2 ${12 + dy}h32`} stroke={k.edge} stroke-width={rail + 2 * k.edgeWidth} />
      <path d={`M2 ${12 + dy}h32`} stroke={k.rail} stroke-width={rail} />
    {/each}
  {:else if kind === 'county'}
    <!-- A sketch lying on a county line: the line shows between the rails. -->
    <path d="M2 12h32" stroke="#161a08" stroke-width="4.4" />
    <path d="M2 12h32" stroke="#c8f53a" stroke-width="2" />
    {#each [-off, off] as dy (dy)}
      <path d={`M2 ${12 + dy}h32`} stroke={k.edge} stroke-width={rail + 2 * k.edgeWidth} />
      <path d={`M2 ${12 + dy}h32`} stroke={k.rail} stroke-width={rail} />
    {/each}
  {:else if kind === 'corner'}
    <rect x="13.6" y="7.6" width="8.8" height="8.8" fill={k.rail} stroke={k.edge} stroke-width="1.6" />
  {:else if kind === 'mark' || kind === 'aim'}
    <circle cx="18" cy="12" r="10" fill="none" stroke={k.edge} stroke-width="5.4" stroke-dasharray={kind === 'aim' ? '4.7 3.2' : undefined} />
    <circle cx="18" cy="12" r="10" fill="none" stroke={k.markRing} stroke-width="2.6" stroke-dasharray={kind === 'aim' ? '4.7 3.2' : undefined} />
    {#if kind === 'mark'}<rect x="14.4" y="8.4" width="7.2" height="7.2" fill={k.rail} stroke={k.edge} stroke-width="1.4" />{/if}
  {:else if kind === 'gap'}
    <path d="M2 12h32" stroke={k.edge} stroke-width={k.gapLineWidth + 2 * k.edgeWidth} />
    <path d="M2 12h32" stroke={k.rail} stroke-width={k.gapLineWidth} stroke-dasharray={`${k.gapLineDash[0] * k.gapLineWidth} ${k.gapLineDash[1] * k.gapLineWidth}`} />
  {:else if kind === 'tie'}
    <path d="M2 12h32" stroke={k.tieCasing} stroke-width={k.tieWidth + 3} stroke-linecap="round" />
    <path d="M3 12h30" stroke={k.edge} stroke-width={k.tieWidth} stroke-linecap="round" stroke-dasharray={`${k.tieDash[0] * k.tieWidth} ${k.tieDash[1] * k.tieWidth}`} />
  {:else if kind === 'label'}
    <rect x="3" y="5" width="30" height="14" rx="6" fill={k.pillFill} stroke={k.pillEdge} stroke-width="1.6" />
    <text x="18" y="12.5" fill={k.pillText}>66 ft</text>
  {/if}
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }

  text {
    font-size: 8.5px;
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
  }
</style>
