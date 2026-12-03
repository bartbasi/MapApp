<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A small picture of a flood zone class as the map draws it: the fill and its
  pattern on the map's open ground. Every number comes from the map palette
  (floodPalette), and the marks are drawn as the map's pattern images are
  (style/images.ts), so the legend matches the map. With no class it is the
  plain ground with a thin edge: not shaded.
-->
<script lang="ts" module>
  let next = 0;
</script>

<script lang="ts">
  import type { FloodClass } from '../map/flood';
  import { basePalette, floodPalette as fp } from '../map/style/palette';

  interface Props {
    /** The class, or null for ground the map does not shade. */
    cls: FloodClass | null;
    width?: number;
    height?: number;
  }

  let { cls, width = 44, height = 30 }: Props = $props();

  const id = `fls-${next++}`;
  const fill = $derived(cls === 'floodway' || cls === 'high' || cls === 'moderate' || cls === 'undetermined' ? fp.fill[cls] : null);
  // The ripple's crest: a quadratic curve whose middle rises as the map's sine does (1.1 px).
  const ripple = (x: number, y: number) => `M${x} ${y}q${fp.rippleLength / 2} -2.2 ${fp.rippleLength} 0`;
  const lightDrop = fp.rippleInkWidth / 2 + 0.55 + 0.2;
</script>

<svg {width} {height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
  <defs>
    {#if cls === 'floodway' || cls === 'undetermined'}
      {@const gap = cls === 'floodway' ? fp.floodwaySpacing : fp.undeterminedSpacing}
      {@const ink = cls === 'floodway' ? fp.ink : fp.grayInk}
      {@const inkW = cls === 'floodway' ? fp.floodwayInkWidth : 1.2}
      {@const inkO = cls === 'floodway' ? fp.floodwayInkOpacity : fp.undeterminedInkOpacity}
      {@const lightW = cls === 'floodway' ? fp.floodwayLightWidth : 1}
      {@const lightO = cls === 'floodway' ? fp.floodwayLightOpacity : 0.55}
      <pattern id={id} width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <rect x="0" y="0" width={inkW} height={gap} fill={ink} fill-opacity={inkO} />
        <rect x={inkW} y="0" width={lightW} height={gap} fill={fp.light} fill-opacity={lightO} />
      </pattern>
    {:else if cls === 'high'}
      <pattern id={id} width={fp.rippleCellW} height={fp.rippleCellH * 2} patternUnits="userSpaceOnUse">
        {#each [[2, 3.5], [2 + fp.rippleCellW / 2, 3.5 + fp.rippleCellH], [2 - fp.rippleCellW / 2, 3.5 + fp.rippleCellH]] as [x, y] (x)}
          <path d={ripple(x!, y! + lightDrop)} fill="none" stroke={fp.light} stroke-opacity={fp.rippleLightOpacity} stroke-width="1.1" stroke-linecap="round" />
          <path d={ripple(x!, y!)} fill="none" stroke={fp.ink} stroke-opacity={fp.rippleInkOpacity} stroke-width={fp.rippleInkWidth} stroke-linecap="round" />
        {/each}
      </pattern>
    {:else if cls === 'moderate'}
      <pattern id={id} width={fp.dotCell} height={fp.dotCell} patternUnits="userSpaceOnUse">
        {#each [fp.dotCell / 4, (3 * fp.dotCell) / 4] as c (c)}
          <circle cx={c} cy={c} r={fp.dotRadius + 0.9} fill={fp.light} fill-opacity={fp.dotLightOpacity} />
          <circle cx={c} cy={c} r={fp.dotRadius} fill={fp.ink} fill-opacity={fp.dotInkOpacity} />
        {/each}
      </pattern>
    {/if}
  </defs>
  <rect x="0.5" y="0.5" width={width - 1} height={height - 1} rx="4" fill={basePalette.land} stroke={fill ? 'none' : '#8a8478'} stroke-width="1" />
  {#if fill}
    <rect x="0" y="0" {width} {height} rx="4" fill={fill} />
    <rect x="0" y="0" {width} {height} rx="4" fill={`url(#${id})`} />
  {/if}
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }
</style>
