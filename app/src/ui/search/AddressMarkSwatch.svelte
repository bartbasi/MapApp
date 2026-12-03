<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A legend swatch for the mark of a picked address, drawn from the same
  palette entries as the map's layers (map/style/address-mark.ts), over the
  map's open ground, so the key matches the map.
  - block: the block's stroke
  - spot: the soft glow at the estimated spot
  - street: the area a street runs through
-->
<script lang="ts">
  import { addressPalette as a, basePalette } from '../../map/style/palette';

  interface Props {
    kind: 'block' | 'spot' | 'street';
    size?: number;
  }

  let { kind, size = 32 }: Props = $props();
  const uid = $props.id();
</script>

<svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
  <rect x="0.5" y="0.5" width="31" height="31" rx="6" fill={basePalette.land} stroke="#c9c3b6" />
  {#if kind === 'block'}
    <line x1="7" y1="24" x2="25" y2="8" stroke={a.stroke} stroke-opacity={a.strokeOpacity} stroke-width="9" stroke-linecap="round" />
  {:else if kind === 'spot'}
    <defs>
      <radialGradient id="glow-{uid}">
        <stop offset="0" stop-color={a.stroke} stop-opacity={a.glowOpacity} />
        <stop offset={1 - a.glowBlur / 2} stop-color={a.stroke} stop-opacity={a.glowOpacity * 0.8} />
        <stop offset="1" stop-color={a.stroke} stop-opacity="0" />
      </radialGradient>
    </defs>
    <circle cx="16" cy="16" r="13" fill="url(#glow-{uid})" />
  {:else}
    <rect x="6" y="9" width="20" height="14" fill={a.stroke} fill-opacity={a.areaFillOpacity} stroke={a.stroke} stroke-opacity={a.strokeOpacity} stroke-width={a.areaEdgeWidth} />
  {/if}
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }
</style>
