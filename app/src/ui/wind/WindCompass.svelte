<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The sixteen compass points as the wedges of a ring, north at the top. A
  tap on a wedge marks it as a good wind or takes the mark off. Each wedge
  is a switch a screen reader names ("North-west, marked"). A marked wedge is
  dark with white letters and a dot, so it shows without colour alone. On the
  folded screen the ring is about 300 px across: each wedge is about 40 px
  wide in its middle and 90 px deep. The middle says "Wind from", since a
  wind is named for where it comes from.
-->
<script lang="ts">
  import { POINTS, SECTOR_COUNT, SECTOR_DEG, pointWords, type Sector } from '../../wind/compass';

  interface Props {
    marked: readonly Sector[];
    onToggle: (s: Sector) => void;
    disabled?: boolean;
  }

  let { marked, onToggle, disabled = false }: Props = $props();

  const OUTER = 98;
  const INNER = 36;
  const LABEL = 70;
  const at = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return [r * Math.sin(a), -r * Math.cos(a)] as const;
  };
  const f = (n: number) => n.toFixed(2);

  function wedge(s: Sector): string {
    const a0 = s * SECTOR_DEG - SECTOR_DEG / 2;
    const a1 = s * SECTOR_DEG + SECTOR_DEG / 2;
    const [ox0, oy0] = at(a0, OUTER);
    const [ox1, oy1] = at(a1, OUTER);
    const [ix1, iy1] = at(a1, INNER);
    const [ix0, iy0] = at(a0, INNER);
    return `M${f(ox0)} ${f(oy0)}A${OUTER} ${OUTER} 0 0 1 ${f(ox1)} ${f(oy1)}L${f(ix1)} ${f(iy1)}A${INNER} ${INNER} 0 0 0 ${f(ix0)} ${f(iy0)}Z`;
  }

  const sectors = Array.from({ length: SECTOR_COUNT }, (_, s) => s);
  /** N, E, S and W in large letters; NE, SE, SW and NW a little smaller; the rest small. */
  const size = (s: Sector) => (s % 4 === 0 ? 17 : s % 2 === 0 ? 12.5 : 9);

  const label = (s: Sector) => {
    const w = pointWords(s);
    return w.charAt(0).toUpperCase() + w.slice(1);
  };

  function key(e: KeyboardEvent, s: Sector) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!disabled) onToggle(s);
    }
  }
</script>

<svg class="rose" viewBox="-100 -100 200 200" role="group" aria-label="Good wind directions">
  {#each sectors as s (s)}
    {@const on = marked.includes(s)}
    {@const [lx, ly] = at(s * SECTOR_DEG, LABEL)}
    {@const [dx, dy] = at(s * SECTOR_DEG, OUTER - 8)}
    <g
      class="wedge"
      class:on
      role="switch"
      tabindex={disabled ? -1 : 0}
      aria-checked={on}
      aria-label={label(s)}
      aria-disabled={disabled}
      onclick={() => !disabled && onToggle(s)}
      onkeydown={(e) => key(e, s)}
    >
      <path d={wedge(s)} />
      <text x={f(lx)} y={f(ly)} font-size={size(s)} class:main={s % 4 === 0}>{POINTS[s]}</text>
      {#if on}<circle cx={f(dx)} cy={f(dy)} r="3.2" />{/if}
    </g>
  {/each}
  <text class="mid" x="0" y="-4">Wind</text>
  <text class="mid" x="0" y="11">from</text>
</svg>

<style>
  .rose {
    display: block;
    width: min(100%, 320px);
    height: auto;
    margin: 6px auto 0;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
  }

  .wedge {
    cursor: pointer;
    outline: none;
  }

  .wedge path {
    fill: var(--surface-alt);
    stroke: var(--surface);
    stroke-width: 1.6;
  }

  .wedge text {
    fill: var(--text);
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
    pointer-events: none;
  }

  .wedge text.main {
    font-weight: 800;
  }

  .wedge.on path {
    fill: var(--accent);
  }

  .wedge.on text {
    fill: var(--accent-text);
  }

  .wedge circle {
    fill: var(--accent-text);
    pointer-events: none;
  }

  .wedge:focus-visible path {
    stroke: var(--focus);
    stroke-width: 3;
  }

  .wedge:active path {
    filter: brightness(0.9);
  }

  .mid {
    fill: var(--text-muted);
    font-size: 11px;
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
  }
</style>
