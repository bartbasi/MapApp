<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The saved sketches, newest first: each with its name, kind, size and day,
  and four actions: show or hide it on the map, change it, place it again,
  delete it (which asks first, in the row itself). A sketch whose save
  failed says it is not saved, with a button to try again. Opening a
  sketch from the list moves the map to it. A stored sketch this
  version cannot read is listed as such, with Delete only. On a phone with no
  place to keep sketches, the list says so at the top.
-->
<script lang="ts">
  import { placeSketch, sketchFigure } from '../../sketch/place-sketch';
  import { NOT_KEPT_TEXT, RETRY_SAVE_TEXT, savedRowText, sketchKindText } from '../../sketch/sketch-text';
  import type { SavedSketch } from '../../sketch/saved-sketch';
  import { formatArea } from '../format';
  import Icon from '../Icon.svelte';
  import type { SketchUi } from './sketch-ui.svelte';

  interface Props {
    ui: SketchUi;
  }

  /** A question opened in place is brought into view, so its buttons are not below the fold. */
  function inView(el: HTMLElement) {
    requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  let { ui }: Props = $props();

  /** The area inside the figure, from its sizes: the same wherever it is placed. */
  function areaOf(s: SavedSketch): string {
    let sqft: number | null = null;
    if (s.source.kind === 'aliquot') {
      const got = placeSketch(s);
      sqft = got.ok ? got.placed.areaSqFt : null;
    } else {
      const fig = sketchFigure(s.source);
      sqft = fig ? (s.options.figure === 'adjusted' ? fig.adjusted : fig.asWritten).areaSqFt : null;
    }
    return sqft === null ? '' : formatArea(sqft * 0.09290304).acres;
  }
</script>

<div class="list">
  {#if !ui.keeps}
    <p class="sk-problem"><Icon name="caution" size={20} /><span>{NOT_KEPT_TEXT}</span></p>
  {/if}
  {#if ui.storeProblem}
    <p class="sk-problem"><Icon name="caution" size={20} /><span>{ui.storeProblem}</span></p>
  {/if}

  <button class="sk-btn primary wide new" onclick={() => ui.newSketch()}><Icon name="plus" />New sketch</button>

  {#if ui.loaded && ui.entries.length === 0}
    <p class="sk-muted empty">No sketches yet. A sketch draws a lot from the sizes on its deed or plat, placed from a corner you stand on or tap.</p>
  {/if}

  <ul class="rows" aria-label="Saved sketches">
    {#each ui.entries as e (e.id)}
      <li>
        {#if e.ok}
          {@const s = e.sketch}
          {@const shown = ui.isShown(s.id)}
          {@const notSaved = ui.unsaved.has(s.id)}
          <button class="head" onclick={() => ui.openFromList(s.id)}>
            <span class="text">
              <strong>{s.name}</strong>
              <span class="sub">{sketchKindText(s)}{#if areaOf(s)}, {areaOf(s)}{/if}</span>
              <span class="sub" class:not-saved={notSaved}>{savedRowText(s, notSaved)}</span>
            </span>
            <Icon name="chevron" />
          </button>
          {#if notSaved}
            <button class="sk-btn retry" onclick={() => void ui.retrySave(s.id)}>{RETRY_SAVE_TEXT}</button>
          {/if}
          {#if ui.confirmDelete === s.id}
            <div class="sk-ask" use:inView role="group" aria-label={`Delete ${s.name}`}>
              <strong>Delete {s.name} from this phone?</strong>
              <div class="sk-actions">
                <button class="sk-btn danger solid" onclick={() => void ui.remove(s.id)}><Icon name="trash" />Delete</button>
                <button class="sk-btn plain" onclick={() => (ui.confirmDelete = null)}>Keep it</button>
              </div>
            </div>
          {:else}
            <div class="acts">
              <button
                onclick={() => ui.setShown(s.id, !shown)}
                aria-pressed={shown}
                disabled={!s.placement && s.source.kind !== 'aliquot'}
                aria-label={shown ? `Hide ${s.name} from the map` : `Show ${s.name} on the map`}
              >
                <Icon name={shown ? 'shown' : 'hidden'} /><span>{shown ? 'On map' : 'Hidden'}</span>
              </button>
              <button onclick={() => ui.edit(s.id)} aria-label={`Change ${s.name}`}><Icon name="edit" /><span>Change</span></button>
              <button onclick={() => ui.placeAgain(s.id)} aria-label={`Place ${s.name} again`}><Icon name="place" /><span>{s.placement || s.source.kind === 'aliquot' ? 'Place again' : 'Place it'}</span></button>
              <button class="del" onclick={() => (ui.confirmDelete = s.id)} aria-label={`Delete ${s.name}`}><Icon name="trash" /><span>Delete</span></button>
            </div>
          {/if}
        {:else}
          <div class="head bad">
            <Icon name="caution" />
            <span class="text">
              <strong>A sketch that cannot be read</strong>
              <span class="sub">It was saved in a form this version of the app cannot read. It can only be deleted.</span>
            </span>
          </div>
          {#if ui.confirmDelete === e.id}
            <div class="sk-ask" use:inView role="group" aria-label="Delete the sketch that cannot be read">
              <strong>Delete this sketch from this phone?</strong>
              <div class="sk-actions">
                <button class="sk-btn danger solid" onclick={() => void ui.remove(e.id)}><Icon name="trash" />Delete</button>
                <button class="sk-btn plain" onclick={() => (ui.confirmDelete = null)}>Keep it</button>
              </div>
            </div>
          {:else}
            <div class="acts one">
              <button class="del" onclick={() => (ui.confirmDelete = e.id)}><Icon name="trash" /><span>Delete</span></button>
            </div>
          {/if}
        {/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .new {
    margin-top: 2px;
  }

  .list > .sk-problem:first-child {
    margin: 0 0 10px;
  }

  .empty {
    margin-top: 12px;
  }

  .rows {
    list-style: none;
    margin: 12px 0 0;
    padding: 0;
  }

  .rows > li {
    padding: 8px 0 10px;
  }

  .rows > li + li {
    border-top: 1px solid var(--line);
  }

  .head {
    width: 100%;
    min-height: 56px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 2px;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  .head.bad {
    cursor: default;
    color: #7a1c12;
  }

  .text {
    flex: 1;
    min-width: 0;
    line-height: 1.25;
  }

  .text strong {
    display: block;
    font-size: 1.08rem;
    overflow-wrap: anywhere;
  }

  .sub {
    display: block;
    margin-top: 2px;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .bad .sub,
  .sub.not-saved {
    color: #7a1c12;
  }

  .sub.not-saved {
    font-weight: 700;
  }

  .retry {
    margin: 2px 0 6px;
  }

  .acts {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
    margin-top: 4px;
  }

  .acts.one {
    grid-template-columns: 1fr 1fr 1fr 1fr;
  }

  .acts button {
    min-height: 56px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 4px 2px;
    border: 0;
    border-radius: var(--radius);
    background: var(--surface-alt);
    font-size: 0.78rem;
    font-weight: 700;
    line-height: 1.1;
    text-align: center;
    cursor: pointer;
  }

  .acts button[aria-pressed='true'] {
    background: var(--accent);
    color: var(--accent-text);
  }

  .acts button.del {
    color: #8a1d12;
  }

  .acts button:disabled {
    opacity: 0.4;
    cursor: default;
  }
</style>
