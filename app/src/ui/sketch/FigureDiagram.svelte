<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A small drawing of a figure with its corners numbered from 1, so the user
  can match the corner he stands on to the paper. A description is drawn
  north up; a rectangle or four-sided lot is drawn as seen from the street,
  with its front at the bottom. The gap of a description that does not close
  is dashed, and the tie from where it commences is dotted. A corner can be
  tapped to pick it; the buttons under the drawing do the same with larger
  targets.
-->
<script lang="ts">
  import { sketchFigure } from '../../sketch/place-sketch';
  import type { CornerRef, SketchSource } from '../../sketch/saved-sketch';
  import { legPoints, type XY } from '../../sketch/traverse';

  interface Props {
    source: SketchSource;
    figure?: 'as-written' | 'adjusted';
    selected?: CornerRef | null;
    /** Corners already marked on the ground. */
    marked?: CornerRef[];
    /** Draw an arrow from the selected corner toward this one: the line being pointed along. */
    toward?: CornerRef | null;
    onPick?: ((c: CornerRef) => void) | undefined;
    height?: number;
  }

  let { source, figure = 'as-written', selected = null, marked = [], toward = null, onPick, height = 150 }: Props = $props();

  const W = 300;
  const PAD = 24;

  /** Shapes are drawn with the front along the bottom: a front running east puts the lot to the north. */
  const shown = $derived.by((): SketchSource => {
    if (source.kind === 'rectangle') return { kind: 'rectangle', rectangle: { ...source.rectangle, frontBearingDeg: 90 } };
    if (source.kind === 'four-sided') return { kind: 'four-sided', fourSided: { ...source.fourSided, frontBearingDeg: 90 } };
    return source;
  });

  const drawing = $derived.by(() => {
    const fig = sketchFigure(shown);
    if (!fig) return null;
    const t = figure === 'adjusted' ? fig.adjusted : fig.asWritten;
    const n = t.legs.length;
    const path: XY[] = [];
    t.legs.forEach((leg, i) => path.push(...(i === 0 ? legPoints(leg, 6) : legPoints(leg, 6).slice(1))));
    const all = [...path, ...fig.tiePoints];
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const span = Math.max(maxX - minX, maxY - minY, 1);
    const H = height;
    const k = Math.min((W - 2 * PAD) / Math.max(maxX - minX, span * 0.05), (H - 2 * PAD) / Math.max(maxY - minY, span * 0.05));
    const ox = (W - (maxX - minX) * k) / 2;
    const oy = (H - (maxY - minY) * k) / 2;
    const at = (p: XY): [number, number] => [ox + (p[0] - minX) * k, H - (oy + (p[1] - minY) * k)];
    const d = (pts: XY[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${at(p)[0].toFixed(1)} ${at(p)[1].toFixed(1)}`).join(' ');
    const closed = t.closure.gapFt < 0.01;
    return {
      H,
      outline: d(path) + (closed ? ' Z' : ''),
      gap: closed ? null : d([t.points[n]!, t.points[0]!]),
      tie: fig.tiePoints.length > 0 ? d(fig.tiePoints) : null,
      corners: t.points.slice(0, n).map((p, i) => ({ ref: i as CornerRef, at: at(p), label: String(i + 1) })),
      commencement: fig.tiePoints.length > 0 ? { ref: 'commencement' as CornerRef, at: at(fig.tiePoints[0]!), label: 'C' } : null,
      front: source.kind === 'rectangle' || source.kind === 'four-sided' ? frontLabel(t.points, at, source) : null,
    };
  });

  function frontLabel(points: XY[], at: (p: XY) => [number, number], s: SketchSource) {
    const start = s.kind === 'rectangle' ? s.rectangle.start : s.kind === 'four-sided' ? s.fourSided.start : 'front-left';
    // The front runs from corner 0 to 1 from the front left, or from corner 3 to 0 from the front right.
    const [a, b] = start === 'front-left' ? [points[0]!, points[1]!] : [points[3]!, points[0]!];
    const pa = at(a);
    const pb = at(b);
    return { x: (pa[0] + pb[0]) / 2, y: Math.max(pa[1], pb[1]) + 24 };
  }

  const all = $derived(drawing ? [...drawing.corners, ...(drawing.commencement ? [drawing.commencement] : [])] : []);
  const arrow = $derived.by(() => {
    if (selected === null || toward === null) return null;
    const a = all.find((c) => c.ref === selected);
    const b = all.find((c) => c.ref === toward);
    if (!a || !b) return null;
    const dx = b.at[0] - a.at[0];
    const dy = b.at[1] - a.at[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const from = [a.at[0] + ux * 17, a.at[1] + uy * 17];
    const to = [b.at[0] - ux * 19, b.at[1] - uy * 19];
    return { d: `M${from[0]!.toFixed(1)} ${from[1]!.toFixed(1)} L${to[0]!.toFixed(1)} ${to[1]!.toFixed(1)}`, tip: to, ux, uy };
  });
</script>

{#if drawing}
  <svg class="figure" viewBox={`0 0 ${W} ${drawing.H}`} role="img" aria-label="The figure with its corners numbered">
    {#if drawing.tie}<path d={drawing.tie} class="tie" />{/if}
    <path d={drawing.outline} class="edge" />
    <path d={drawing.outline} class="rail" />
    {#if drawing.gap}<path d={drawing.gap} class="gap-edge" /><path d={drawing.gap} class="gap" />{/if}
    {#if drawing.front}<text x={drawing.front.x} y={drawing.front.y} class="front">Front</text>{/if}
    {#if arrow}
      <path d={arrow.d} class="arrow" />
      <path
        d={`M${arrow.tip[0]! + arrow.ux * 2} ${arrow.tip[1]! + arrow.uy * 2} l${-arrow.ux * 10 - arrow.uy * 6} ${-arrow.uy * 10 + arrow.ux * 6} l${arrow.uy * 12} ${-arrow.ux * 12} z`}
        class="arrow-tip"
      />
    {/if}
    {#each all as c (c.ref)}
      <g
        class="corner"
        class:selected={c.ref === selected}
        class:marked={marked.includes(c.ref)}
        role="presentation"
        onclick={() => onPick?.(c.ref)}
      >
        <circle cx={c.at[0]} cy={c.at[1]} r="18" class="hit" />
        {#if marked.includes(c.ref)}<circle cx={c.at[0]} cy={c.at[1]} r="15.5" class="ring" />{/if}
        <circle cx={c.at[0]} cy={c.at[1]} r="11.5" class="dot" />
        <text x={c.at[0]} y={c.at[1]}>{c.label}</text>
      </g>
    {/each}
  </svg>
{/if}

<style>
  .figure {
    display: block;
    width: 100%;
    max-width: 360px;
    height: auto;
    margin: 0 auto;
    overflow: visible;
  }

  .edge {
    fill: rgba(25, 211, 240, 0.12);
    stroke: #062a33;
    stroke-width: 6;
    stroke-linejoin: round;
  }

  .rail {
    fill: none;
    stroke: #19d3f0;
    stroke-width: 2.5;
    stroke-linejoin: round;
  }

  /* As on the map: cyan dashes on the dark edge. */
  .gap-edge {
    fill: none;
    stroke: #062a33;
    stroke-width: 5;
  }

  .gap {
    fill: none;
    stroke: #19d3f0;
    stroke-width: 2.6;
    stroke-dasharray: 6 5;
  }

  .tie {
    fill: none;
    stroke: #062a33;
    stroke-width: 2.5;
    stroke-dasharray: 1 5;
    stroke-linecap: round;
  }

  .front {
    font-size: 13px;
    font-weight: 700;
    fill: var(--text-muted);
    text-anchor: middle;
    dominant-baseline: middle;
  }

  .arrow {
    stroke: var(--accent);
    stroke-width: 3;
    stroke-dasharray: 5 4;
    fill: none;
  }

  .arrow-tip {
    fill: var(--accent);
  }

  .corner {
    cursor: pointer;
    outline: none;
  }

  .hit {
    fill: transparent;
  }

  .dot {
    fill: #ffffff;
    stroke: #14130f;
    stroke-width: 2;
  }

  .ring {
    fill: none;
    stroke: #14130f;
    stroke-width: 3;
  }

  .corner text {
    font-size: 13px;
    font-weight: 800;
    fill: #14130f;
    text-anchor: middle;
    dominant-baseline: central;
    pointer-events: none;
  }

  .corner.selected .dot {
    fill: var(--accent);
    stroke: #14130f;
  }

  .corner.selected text {
    fill: #ffffff;
  }
</style>
