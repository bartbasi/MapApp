<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A waypoint's pin as the map draws it (map/style/waypoints.ts): a disc in its
  color with a white edge and a dark edge, and its type's picture, drawn from
  the same parts as the map's image (map/style/waypoint-glyphs.ts).
-->
<script lang="ts">
  import { waypointPalette as wp } from '../../map/style/palette';
  import { WAYPOINT_GLYPHS, arcEnds } from '../../map/style/waypoint-glyphs';
  import type { WaypointColor, WaypointType } from '../../waypoints/waypoint';
  import { darkGlyph, pinFill } from '../../waypoints/waypoint-features';

  interface Props {
    type: WaypointType;
    color: WaypointColor;
    size?: number;
  }

  let { type, color, size = 36 }: Props = $props();

  const ink = $derived(darkGlyph(color) ? wp.glyphDark : wp.glyphLight);
  const parts = $derived(WAYPOINT_GLYPHS[type]);
  // The pin is 30 units across in a 32 unit box; the picture sits in its middle at the map's size.
  const g = wp.glyphSize / 24;
</script>

<svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
  <circle cx="16" cy="16" r={wp.pinRadius + wp.whiteEdge + wp.darkEdge} fill={wp.dark} />
  <circle cx="16" cy="16" r={wp.pinRadius + wp.whiteEdge} fill={wp.white} />
  <circle cx="16" cy="16" r={wp.pinRadius} fill={pinFill(color)} />
  <g transform={`translate(${16 - wp.glyphSize / 2} ${16 - wp.glyphSize / 2}) scale(${g})`} fill={ink} stroke={ink} stroke-linecap="round">
    {#each parts as p, i (i)}
      {#if p.k === 'seg'}
        <line x1={p.a[0]} y1={p.a[1]} x2={p.b[0]} y2={p.b[1]} stroke-width={p.w} />
      {:else if p.k === 'disc'}
        <circle cx={p.c[0]} cy={p.c[1]} r={p.r} stroke="none" />
      {:else if p.k === 'ring'}
        <circle cx={p.c[0]} cy={p.c[1]} r={p.r} fill="none" stroke-width={p.w} />
      {:else}
        {@const [s, e] = arcEnds(p)}
        <path d={`M${s[0]} ${s[1]}A${p.r} ${p.r} 0 ${(((p.to - p.from) % 360) + 360) % 360 > 180 ? 1 : 0} 1 ${e[0]} ${e[1]}`} fill="none" stroke-width={p.w} />
      {/if}
    {/each}
  </g>
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }
</style>
