<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The flood zone at a tapped spot: the class in plain words with its map
  swatch, what it means, the sentence about the whole tapped parcel, FEMA's
  zone code, elevation, map panel and dates, then the notice, a link to
  FEMA's official map and the credit. The words come from flood/flood-text.ts.
  The class is said in words and shown with its pattern, so colour never
  carries it alone.
-->
<script lang="ts">
  import { FEMA_MAP_HOST, FEMA_MAP_URL, FLOOD_NOTICE, type FloodPointText } from '../flood/flood-text';
  import type { ArchiveSource } from '../platform/archive-meta';
  import FloodSwatch from './FloodSwatch.svelte';
  import { formatDate } from './format';
  import Icon from './Icon.svelte';

  interface Props {
    point: FloodPointText;
    /** The sentence about the whole tapped parcel, or null when no parcel was tapped. */
    parcel?: { text: string; high: boolean; pending: boolean } | null;
    /** The sources of the archive that answered, from its metadata. */
    sources: ArchiveSource[];
  }

  let { point, parcel = null, sources }: Props = $props();
</script>

<section class="flood" aria-label="Flood zone">
  <p class="kicker"><Icon name="flood" size={20} />Flood zone at the tapped spot</p>
  <div class="headline">
    {#if point.cls}
      <FloodSwatch cls={point.cls} width={40} height={32} />
    {/if}
    <h3>{point.title}</h3>
  </div>
  {#each point.lines as line (line)}
    <p class="line">{line}</p>
  {/each}

  {#if parcel}
    <p class="parcel" class:high={parcel.high} class:pending={parcel.pending} aria-live="polite">
      <Icon name="parcel" size={24} />
      <span><strong>Whole parcel.</strong> {parcel.text}</span>
    </p>
  {/if}

  {#if point.facts.length}
    <dl>
      {#each point.facts as fact (fact.label)}
        <dt>{fact.label}</dt>
        <dd>
          {fact.value}
          {#if fact.note}<span class="note">{fact.note}</span>{/if}
        </dd>
      {/each}
    </dl>
  {/if}

  {#if point.notice}
    <p class="notice">{FLOOD_NOTICE}</p>
  {/if}
  <a class="source" href={FEMA_MAP_URL} target="_blank" rel="noopener noreferrer">
    <span>FEMA’s official flood map ({FEMA_MAP_HOST})</span>
    <Icon name="external" size={20} />
  </a>

  {#if point.notice && sources.length}
    <ul class="credits" aria-label="Flood zone data sources">
      {#each sources as src (src.name + src.credit)}
        <li>{src.credit} ({src.license}; {src.name}, file of {formatDate(src.dataDate)})</li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .flood {
    margin: 0;
  }

  .kicker {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 6px;
    font-size: 0.85rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-muted);
  }

  .headline {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  h3 {
    margin: 0;
    font-size: 1.4rem;
    font-weight: 800;
    line-height: 1.15;
  }

  .line {
    margin: 8px 0 0;
    line-height: 1.4;
  }

  /* The whole-parcel sentence: a block of its own. A high-risk finding has a heavy solid edge; the others a plain one. */
  .parcel {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    margin: 14px 0 0;
    padding: 10px 12px;
    border-radius: var(--radius);
    border: 2px solid var(--line-strong);
    background: var(--surface-alt);
    line-height: 1.35;
  }

  .parcel.high {
    border: 4px solid #07335c;
    background: #e3f0fb;
    color: #0a1e33;
  }

  .parcel.pending {
    border-style: dashed;
    color: var(--text-muted);
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 14px;
    margin: 14px 0 0;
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

  .note {
    display: block;
    font-weight: 400;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  .notice {
    margin: 14px 0 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--surface-alt);
    font-size: 0.92rem;
    line-height: 1.4;
  }

  .source {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: var(--touch);
    margin-top: 4px;
    color: inherit;
    font-weight: 700;
    line-height: 1.25;
  }

  .credits {
    margin: 6px 0 0;
    padding: 8px 0 0;
    list-style: none;
    border-top: 1px solid var(--line);
    font-size: 0.75rem;
    line-height: 1.35;
    color: var(--text-muted);
  }

  .credits li + li {
    margin-top: 4px;
  }
</style>
