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

  Under them, the dimensions of the parcel's outline: its sides, perimeter,
  longest and shortest side, and the area of its lines beside the county's
  acreage (parcels/dimension-text.ts). The lengths are also on the map.
-->
<script lang="ts">
  import type { DimensionSummary } from '../parcels/dimension-text';
  import type { ParcelPanel } from '../parcels/parcel-panel';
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
  }

  let { panel, dimensions = null, flood = null }: Props = $props();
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
          <dl>
            {#each dimensions.facts as fact (fact.label)}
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
