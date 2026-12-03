<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The measuring tool's cross, fixed at the middle of the map. The user moves
  the map to put the cross on a spot and taps Add point: a fingertip never
  covers the spot being placed. The middle is left open, so the position
  marker or a property corner shows through it. Black arms with a white edge
  read on the pale map and on dark imagery alike.
-->
<script lang="ts">
  interface Props {
    /**
     * Pixels at the bottom of the map the cross keeps clear of (the sketch
     * tool sets the map's padding to match, so the map's middle is the
     * cross). 0 by default: the middle of the whole map.
     */
    bottom?: number;
  }

  let { bottom = 0 }: Props = $props();
</script>

<div class="cross" aria-hidden="true" style:top={`calc((100% - ${bottom}px) / 2)`}>
  <svg viewBox="0 0 64 64" width="64" height="64">
    <g stroke-linecap="round">
      <path d="M32 4v16M32 44v16M4 32h16M44 32h16" stroke="#ffffff" stroke-width="7" />
      <path d="M32 4v16M32 44v16M4 32h16M44 32h16" stroke="#111111" stroke-width="3" />
    </g>
    <circle cx="32" cy="32" r="1.8" fill="#111111" stroke="#ffffff" stroke-width="1.2" />
  </svg>
</div>

<style>
  .cross {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 64px;
    height: 64px;
    margin: -32px 0 0 -32px;
    z-index: 3;
    pointer-events: none;
  }

  svg {
    display: block;
  }
</style>
