<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A section drawn as a square, north up, cut into quarters and sixteenths,
  with the part picked filled in. While the corners are marked, the tract
  whose corners they are is outlined and its corners are named, the one to
  mark next ringed and those done ticked. A drawing, not the ground: real
  sections are not perfect squares.
-->
<script lang="ts">
  import type { AliquotStep } from '../../sketch/aliquot';
  import { partBox } from '../../sketch/sketch-forms';

  interface Props {
    steps: AliquotStep[];
    /** The tract whose corners are marked: the first steps of the part, none for the section. */
    outer?: AliquotStep[] | null;
    /** How many corners are marked, in the order north-west, north-east, south-east, south-west. */
    done?: number;
    size?: number;
  }

  let { steps, outer = null, done = 0, size = 150 }: Props = $props();

  const S = 200;
  const P = 26;
  const inner = S - 2 * P;
  const box = $derived(partBox(steps));
  const out = $derived(outer ? partBox(outer) : null);
  const px = (b: { x: number; y: number; w: number; h: number }) => ({ x: P + b.x * inner, y: P + (1 - b.y - b.h) * inner, w: b.w * inner, h: b.h * inner });
  const part = $derived(px(box));
  const tract = $derived(out ? px(out) : null);
  const corners = $derived(
    tract
      ? [
          { name: 'NW', x: tract.x, y: tract.y },
          { name: 'NE', x: tract.x + tract.w, y: tract.y },
          { name: 'SE', x: tract.x + tract.w, y: tract.y + tract.h },
          { name: 'SW', x: tract.x, y: tract.y + tract.h },
        ]
      : [],
  );
</script>

<svg class="part" viewBox={`0 0 ${S} ${S}`} width={size} height={size} role="img" aria-label="The part of the section">
  <rect x={P} y={P} width={inner} height={inner} class="section" />
  {#each [0.25, 0.5, 0.75] as f (f)}
    <path d={`M${P + f * inner} ${P}v${inner}M${P} ${P + f * inner}h${inner}`} class={f === 0.5 ? 'quarter' : 'sixteenth'} />
  {/each}
  <rect x={part.x} y={part.y} width={part.w} height={part.h} class="picked" />
  {#if tract}
    <rect x={tract.x} y={tract.y} width={tract.w} height={tract.h} class="tract" />
    {#each corners as c, i (c.name)}
      <circle cx={c.x} cy={c.y} r={i === done ? 12 : 9} class="corner" class:next={i === done} class:done={i < done} />
      <text x={c.x + (c.x > S / 2 ? 14 : -14)} y={c.y + (c.y > S / 2 ? 14 : -14)} class="cname">{c.name}</text>
      {#if i < done}<path d={`M${c.x - 4} ${c.y}l3 3 5-6`} class="tick" />{/if}
    {/each}
  {/if}
  <text x={S / 2} y={12} class="north">N</text>
</svg>

<style>
  .part {
    display: block;
    flex: none;
  }

  .section {
    fill: #f5f2e7;
    stroke: #14130f;
    stroke-width: 2.5;
  }

  .quarter {
    stroke: #8a8478;
    stroke-width: 1.6;
  }

  .sixteenth {
    stroke: #d4d0c6;
    stroke-width: 1;
    stroke-dasharray: 3 3;
  }

  .picked {
    fill: #19d3f0;
    stroke: #062a33;
    stroke-width: 2.5;
  }

  .tract {
    fill: none;
    stroke: #1f4d2e;
    stroke-width: 3;
    stroke-dasharray: 7 4;
  }

  .corner {
    fill: #ffffff;
    stroke: #14130f;
    stroke-width: 2;
  }

  .corner.next {
    fill: #ffd400;
    stroke-width: 3;
  }

  .corner.done {
    fill: #1f4d2e;
  }

  .tick {
    fill: none;
    stroke: #ffffff;
    stroke-width: 2.2;
  }

  .cname,
  .north {
    font-size: 12px;
    font-weight: 800;
    fill: #14130f;
    text-anchor: middle;
    dominant-baseline: central;
  }
</style>
