<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The parcel at a tapped point: owner name, acreage, parcel ID, county and
  data date, and the statement that the lines are not a legal survey.
  Nothing else about a parcel is ever shown (D8, D25). Parcels stacked on
  the same spot are listed after the first, in a scrolling list. The words
  come from parcels/parcel-panel.ts.

  With the flood layer on, the one sentence about the whole parcel and
  FEMA's flood map comes straight after them (FloodParcelLine.svelte).

  Under them, the dimensions of the parcel's outline: every side by the way
  it faces and its length (parcels/side-list.ts), folded after a few with
  "Show all sides", the perimeter, and the area of its lines beside the
  county's acreage (parcels/dimension-text.ts). The lengths are also on the
  map; when the position marker stands on the lot and the labels near it
  give way (D26), one line says to read them here.
-->
<script lang="ts">
  import type { DimensionSummary } from '../parcels/dimension-text';
  import type { ParcelPanel } from '../parcels/parcel-panel';
  import { MARKER_ON_LOT_TEXT, SIDES_FOLD_OVER, SIDES_SHOWN, sideCount } from '../parcels/side-list';
  import FloodParcelLine from './FloodParcelLine.svelte';
  import { splitIds } from './format';
  import Icon from './Icon.svelte';
  import ParcelLineSwatch from './ParcelLineSwatch.svelte';

  interface Props {
    panel: ParcelPanel;
    /** The first parcel's dimensions, once its outline is read; null for none. */
    dimensions?: DimensionSummary | null;
    /** The whole-parcel flood sentence, while the flood layer is on; null otherwise. */
    flood?: { text: string; high: boolean; pending: boolean } | null;
    /** The position marker stands on this parcel: the map leaves out the lengths near it. */
    markerOnLot?: boolean;
  }

  let { panel, dimensions = null, flood = null, markerOnLot = false }: Props = $props();

  /** The whole list of sides is open; a new parcel starts folded. */
  let allSides = $state(false);
  $effect(() => {
    void dimensions;
    allSides = false;
  });

  const total = $derived(dimensions?.kind === 'ready' ? sideCount(dimensions.sides) : 0);
  const folded = $derived(total > SIDES_FOLD_OVER && !allSides);
  /** The groups as shown: cut after SIDES_SHOWN sides while folded. */
  const shownGroups = $derived.by(() => {
    if (dimensions?.kind !== 'ready') return [];
    if (!folded) return dimensions.sides;
    let left = SIDES_SHOWN;
    const out = [];
    for (const g of dimensions.sides) {
      if (left <= 0) break;
      out.push({ ...g, items: g.items.slice(0, left) });
      left -= g.items.length;
    }
    return out;
  });
</script>

{#if panel.kind === 'parcels'}
  <section class="parcel" aria-label="Parcel">
    <p class="kicker"><ParcelLineSwatch width={30} height={20} />Property lines</p>
    <h3>{panel.first.owner}</h3>
    <dl>
      {#each panel.first.facts as fact (fact.label)}
        <dt>{fact.label}</dt>
        <dd>{fact.value}</dd>
      {/each}
    </dl>
    {#if flood}
      <FloodParcelLine line={flood} />
    {/if}
    {#if dimensions}
      <section class="dimensions" aria-label="Dimensions">
        <p class="kicker"><Icon name="ruler" size={20} />Dimensions</p>
        {#if dimensions.kind === 'pending'}
          <p class="plain-note">Measuring the lines.</p>
        {:else if dimensions.kind === 'unavailable'}
          <p class="plain-note">{dimensions.text}</p>
        {:else}
          {#if markerOnLot}
            <p class="on-lot"><Icon name="ruler" size={18} /><span>{MARKER_ON_LOT_TEXT}</span></p>
          {/if}
          <dl>
            {#each dimensions.facts.slice(0, 1) as fact (fact.label)}
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            {/each}
          </dl>
          <div class="sides" aria-label="Side lengths">
            {#each shownGroups as group, gi (gi)}
              {#if group.title}<p class="group">{group.title}</p>{/if}
              <ol>
                {#each group.items as side, si (si)}
                  <li><span class="side-name">{side.name}</span><span class="side-length">{side.length}</span></li>
                {/each}
              </ol>
            {/each}
            {#if total > SIDES_FOLD_OVER}
              <button class="more" onclick={() => (allSides = !allSides)} aria-expanded={allSides}>
                {allSides ? 'Show fewer sides' : `Show all ${total} sides`}
              </button>
            {/if}
          </div>
          <dl>
            {#each dimensions.facts.slice(1) as fact (fact.label)}
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            {/each}
          </dl>
          {#each dimensions.notes as note (note)}
            <p class="plain-note">{note}</p>
          {/each}
        {/if}
      </section>
    {/if}
    {#if panel.others.length}
      <p class="others-title">{panel.others.length === 1 ? '1 more parcel' : `${panel.others.length} more parcels`} at this spot</p>
      <ul class="others">
        {#each panel.others as line, i (i)}
          <li>{#each splitIds(line) as piece, j (j)}{#if piece.id}<span class="nb">{piece.text}</span>{:else}{piece.text}{/if}{/each}</li>
        {/each}
      </ul>
    {/if}
    <p class="survey">{panel.survey}</p>
  </section>
{:else}
  <section class="parcel plain" aria-label="Property lines">
    <div class="headline">
      <Icon name={panel.kind === 'gap' ? 'gap' : 'no-lines'} size={26} />
      <h3>{panel.title}</h3>
    </div>
    {#if panel.text}
      <p>{panel.text}</p>
    {/if}
  </section>
{/if}

<style>
  .parcel {
    margin: 0;
  }

  .kicker {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 2px;
    font-size: 0.85rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-muted);
  }

  h3 {
    margin: 0 0 10px;
    font-size: 1.3rem;
    font-weight: 800;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 14px;
    margin: 0;
  }

  dt {
    color: var(--text-muted);
    font-size: 0.9rem;
    padding-top: 2px;
  }

  dd {
    margin: 0;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .dimensions {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }

  .dimensions .kicker {
    margin-bottom: 8px;
  }

  .on-lot {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin: 0 0 10px;
    padding: 8px 10px;
    border-radius: 10px;
    background: var(--surface-alt);
    font-size: 0.92rem;
    line-height: 1.35;
  }

  .sides {
    margin: 6px 0 10px;
  }

  .sides ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .sides li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 5px 0;
    border-bottom: 1px solid var(--line);
  }

  .side-name {
    color: var(--text-muted);
  }

  .side-length {
    font-weight: 700;
    white-space: nowrap;
  }

  .group {
    margin: 10px 0 2px;
    font-weight: 700;
    font-size: 0.92rem;
  }

  .more {
    min-height: var(--touch);
    margin-top: 6px;
    padding: 0 14px;
    border: 1px solid var(--line-strong);
    border-radius: 999px;
    background: var(--surface);
    color: inherit;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  .plain-note {
    margin: 8px 0 0;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .others-title {
    margin: 14px 0 4px;
    font-weight: 700;
  }

  .others {
    margin: 0;
    padding: 0;
    list-style: none;
    max-height: 12em;
    overflow-y: auto;
    border-top: 1px solid var(--line);
    font-size: 0.92rem;
  }

  .others li {
    padding: 5px 0;
    border-bottom: 1px solid var(--line);
  }

  .nb {
    white-space: nowrap;
  }

  .survey {
    margin: 14px 0 0;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .headline {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .plain h3 {
    margin: 0;
    font-size: 1.15rem;
  }

  .plain p {
    margin: 8px 0 0;
  }
</style>
