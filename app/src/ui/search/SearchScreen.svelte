<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The address search screen, inside the panel frame (Panel.svelte): a bottom
  sheet folded, beside the map unfolded. From the top: the search box, then
  one of these:
  - nothing typed: remembered searches, or a short hint;
  - typing: street names under the box, nearest first;
  - after a search: the headline and the results, nearest to the middle of
    the map first;
  - a picked result: its line, why the spot is approximate (once), and what
    the mark on the map means.
  Every sentence comes from search/wording.ts. The box stays at the top of
  the screen while the list under it scrolls, so it is in view with the
  keyboard up (keyboard.ts).
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { StreetSuggestion } from '../../search';
  import {
    MARK_LEGEND,
    RECENT_CLEAR,
    RECENT_TITLE,
    SEARCH_FAILED,
    SEARCH_HINT,
    TAP_A_LOT_NOTE,
    NEAREST_FIRST,
    addressPlacesText,
    awayText,
    fromMiddleText,
    notUsedText,
    recentKeptText,
    searchHeadline,
  } from '../../search/wording';
  import { formatDistance } from '../format';
  import Icon from '../Icon.svelte';
  import { streetIsStraight } from '../../search/address-mark';
  import AddressMarkSwatch from './AddressMarkSwatch.svelte';
  import { PageHeights, keyboardLikelyUp, keyboardOverlap } from './keyboard';
  import type { SearchUi } from './search-ui.svelte';

  interface Props {
    ui: SearchUi;
    /** Address data is installed for at least one county. */
    hasAddresses: boolean;
    /** The counties whose addresses are on the phone, such as "Macon County". */
    places: readonly string[];
    /** The counties whose property lines are on the map now, so the user can tap a lot near the mark. */
    linesShownIn: ReadonlySet<string>;
  }

  let { ui, hasAddresses, places, linesShownIn }: Props = $props();

  let input: HTMLInputElement | undefined = $state();

  const response = $derived(ui.response);
  const results = $derived(response?.results ?? []);
  const picked = $derived(ui.picked);
  /**
   * Over a single result shown at once, the headline would repeat what the
   * result's own line and note say (the ZIP code, the number not listed).
   * Only the typed words that were left out are added.
   */
  const pickedHeadline = $derived(response && picked && results.length === 1 ? notUsedText(response.ignoredWords, response.parsed.zip !== null) : '');
  const noData = searchHeadline({ outcome: 'no-data', notInZip: null, total: 0, shown: 0, ignoredWords: [], streets: 0, zipTyped: false });
  const placesText = $derived(addressPlacesText(places));

  function distanceText(m: number | null): string {
    return m === null ? '' : fromMiddleText(formatDistance(m, { rounding: 'about' }).imperial);
  }

  function awayFrom(m: number): string {
    return awayText(formatDistance(m, { rounding: 'about' }).imperial);
  }

  /** A street name offered under the box: the number typed so far, and the street, without the ZIP code. */
  function suggestionName(s: StreetSuggestion): string {
    const tail = `, ${s.zip}`;
    return s.fill.endsWith(tail) ? s.fill.slice(0, -tail.length) : s.fill;
  }

  function closeKeyboard() {
    input?.blur();
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    closeKeyboard();
    void ui.search();
  }

  function useSuggestion(s: StreetSuggestion) {
    closeKeyboard();
    ui.useSuggestion(s);
  }

  function useRecent(t: string) {
    closeKeyboard();
    void ui.search(t);
  }

  function clearText() {
    ui.clearText();
    input?.focus();
  }

  /** Keeps the box's focus while a button under it is pressed, so the list does not move under the finger. */
  function keepFocus(e: PointerEvent) {
    if (ui.focused) e.preventDefault();
  }

  // The keyboard, as far as the page can tell (keyboard.ts), and the part of
  // the page it covers when it is drawn over the page, for the panel frame.
  const heights = new PageHeights();
  $effect(() => {
    const vv = window.visualViewport;
    const check = () => {
      const h = window.innerHeight;
      const tallest = heights.see(window.innerWidth, h);
      const overlap = vv ? keyboardOverlap(h, vv.height, vv.offsetTop) : 0;
      document.documentElement.style.setProperty('--keyboard', `${ui.focused ? overlap : 0}px`);
      ui.keyboardUp = keyboardLikelyUp({ focused: ui.focused, height: h, tallest, overlap });
    };
    void ui.focused;
    check();
    window.addEventListener('resize', check);
    vv?.addEventListener('resize', check);
    vv?.addEventListener('scroll', check);
    return () => {
      window.removeEventListener('resize', check);
      vv?.removeEventListener('resize', check);
      vv?.removeEventListener('scroll', check);
      document.documentElement.style.removeProperty('--keyboard');
    };
  });

  onMount(() => {
    ui.closeKeyboard = closeKeyboard;
    if (hasAddresses) ui.prepare();
    // A new search starts in the box, with the keyboard up. A screen opened again on a result or a list stays as it was.
    if (hasAddresses && !ui.response && !ui.picked) input?.focus();
    return () => {
      if (ui.closeKeyboard === closeKeyboard) ui.closeKeyboard = null;
      ui.focused = false;
      ui.keyboardUp = false;
    };
  });
</script>

<div class="search">
  <form class="box" role="search" onsubmit={submit}>
    <div class="field">
      <span class="lead" aria-hidden="true"><Icon name="search" size={22} /></span>
      <input
        bind:this={input}
        type="text"
        value={ui.text}
        oninput={(e) => ui.input(e.currentTarget.value)}
        onfocus={() => (ui.focused = true)}
        onblur={() => (ui.focused = false)}
        aria-label="Address"
        placeholder="Number and street"
        enterkeyhint="search"
        inputmode="text"
        autocomplete="off"
        autocapitalize="words"
        spellcheck="false"
        disabled={!hasAddresses}
      />
      {#if ui.text}
        <button type="button" class="clear" onpointerdown={keepFocus} onclick={clearText} aria-label="Clear the box"><Icon name="close" size={26} /></button>
      {/if}
    </div>
    <button type="submit" class="go" disabled={!hasAddresses || !ui.text.trim()} onpointerdown={keepFocus}>Find</button>
  </form>

  {#if ui.preparing}
    <p class="status" role="status">{ui.preparing}</p>
  {:else if ui.searching}
    <p class="status" role="status">Looking...</p>
  {/if}
  {#if ui.failed}
    <p class="problem" role="alert"><Icon name="caution" size={20} /><span>{SEARCH_FAILED}</span></p>
  {/if}

  {#if !hasAddresses}
    <p class="headline">{noData}</p>
  {:else if picked}
    {#if pickedHeadline}<p class="headline">{pickedHeadline}</p>{/if}
    <section class="picked" aria-label="Result">
      <p class="line">{picked.line}</p>
      {#if picked.distanceM !== null && results.length > 1}<p class="sub">{distanceText(picked.distanceM)}</p>{/if}
      <p class="note">{picked.note}</p>
      {#if placesText && response?.notInZip}<p class="muted tight">{placesText}</p>{/if}
      {#if linesShownIn.has(picked.source.county)}<p class="note lots">{TAP_A_LOT_NOTE}</p>{/if}
      <div class="actions">
        {#if ui.mark?.result === picked}
          <button class="secondary" onclick={() => ui.clearMark()}>Clear the mark</button>
        {/if}
        <button class="secondary" onclick={() => ui.pick(picked)}>Show on the map</button>
      </div>
      <ul class="legend" aria-label="On the map">
        {#if picked.placement === 'block'}
          <li><AddressMarkSwatch kind="block" size={28} /><span>{MARK_LEGEND.block}</span></li>
          <li><AddressMarkSwatch kind="spot" size={28} /><span>{MARK_LEGEND.spot}</span></li>
        {:else}
          {#if streetIsStraight(picked)}
            <li><AddressMarkSwatch kind="block" size={28} /><span>{MARK_LEGEND.streetLine}</span></li>
          {:else}
            <li><AddressMarkSwatch kind="street" size={28} /><span>{MARK_LEGEND.street}</span></li>
          {/if}
          <li><AddressMarkSwatch kind="spot" size={28} /><span>{MARK_LEGEND.middle}</span></li>
        {/if}
      </ul>
      {#if results.length > 1}
        <button class="wide" onclick={() => ui.backToList()}><Icon name="back" size={22} /><span>All {results.length} places</span></button>
      {/if}
    </section>
  {:else if response}
    <p class="headline">{response.headline}</p>
    {#if results.length > 1 && results[0]?.distanceM !== null}<p class="muted tight">{NEAREST_FIRST}</p>{/if}
    {#if results.length > 0}
      <ul class="rows" aria-label="Results">
        {#each results as r (`${r.source.archiveId}|${r.id}|${r.zip}`)}
          <li>
            <button class="row" class:marked={ui.mark?.result === r} onclick={() => ui.pick(r)}>
              <AddressMarkSwatch kind={r.placement === 'block' ? 'spot' : 'street'} size={30} />
              <span class="text"><strong>{r.line}</strong>{#if r.distanceM !== null}<span class="sub">{awayFrom(r.distanceM)}</span>{/if}</span>
              <Icon name="chevron" />
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    {#if placesText && (results.length === 0 || response.notInZip !== null)}
      <p class="muted">{placesText}</p>
    {/if}
  {:else if ui.text.trim()}
    {#if ui.suggestions.length > 0}
      <ul class="rows" aria-label="Streets">
        {#each ui.suggestions as s (`${s.source.archiveId}|${s.id}`)}
          <li>
            <button class="row" onpointerdown={keepFocus} onclick={() => useSuggestion(s)}>
              <Icon name="street" size={26} />
              <span class="text"><strong>{suggestionName(s)}</strong><span class="sub">ZIP code {s.zip}</span></span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {:else}
    {#if ui.recent.length > 0}
      <h3>{RECENT_TITLE}</h3>
      <ul class="rows" aria-label={RECENT_TITLE}>
        {#each ui.recent as t (t)}
          <li>
            <button class="row" onpointerdown={keepFocus} onclick={() => useRecent(t)}>
              <Icon name="clock" size={24} />
              <span class="text"><strong>{t}</strong></span>
            </button>
          </li>
        {/each}
      </ul>
      <p class="muted">{recentKeptText(ui.recentKept)}</p>
      <button class="wide plain" onpointerdown={keepFocus} onclick={() => ui.forgetRecent()}><Icon name="trash" size={22} /><span>{RECENT_CLEAR}</span></button>
    {:else}
      <p class="muted">{SEARCH_HINT}</p>
    {/if}
    {#if placesText}<p class="muted">{placesText}</p>{/if}
  {/if}
</div>

<style>
  /* The box stays at the top of the panel while the list under it scrolls. */
  .box {
    position: sticky;
    top: -14px;
    z-index: 1;
    display: flex;
    gap: 8px;
    margin: -14px -16px 0;
    padding: 12px 16px 10px;
    background: var(--surface);
  }

  .field {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
  }

  .lead {
    position: absolute;
    left: 12px;
    color: var(--text-muted);
    pointer-events: none;
  }

  input {
    width: 100%;
    min-height: 56px;
    padding: 0 52px 0 42px;
    border: 2px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 1.15rem;
    font-weight: 600;
  }

  input::placeholder {
    color: var(--text-muted);
    font-weight: 400;
  }

  input:focus {
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
  }

  .clear {
    position: absolute;
    right: 4px;
    width: var(--touch);
    height: var(--touch);
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: var(--surface-alt);
    cursor: pointer;
  }

  .go {
    flex: none;
    min-width: 72px;
    min-height: 56px;
    padding: 0 14px;
    border: 0;
    border-radius: var(--radius);
    background: var(--accent);
    color: var(--accent-text);
    font-size: 1.1rem;
    font-weight: 700;
    cursor: pointer;
  }

  .go:disabled {
    opacity: 0.45;
    cursor: default;
  }

  p {
    margin: 0;
  }

  .status {
    margin-top: 6px;
    font-weight: 600;
    color: var(--text-muted);
  }

  .problem {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin-top: 8px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fbe9e7;
    color: #7a1c12;
    font-weight: 600;
  }

  .headline {
    margin-top: 10px;
    font-size: 1.1rem;
    font-weight: 800;
    line-height: 1.3;
  }

  h3 {
    margin: 12px 0 4px;
    font-size: 0.85rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-muted);
  }

  .rows {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
  }

  .rows li + li {
    border-top: 1px solid var(--line);
  }

  .row {
    width: 100%;
    min-height: 56px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 4px;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  .row:active {
    background: var(--surface-alt);
  }

  .row.marked {
    box-shadow: inset 5px 0 0 var(--accent);
    padding-left: 12px;
  }

  .row .text {
    flex: 1;
    min-width: 0;
    line-height: 1.25;
  }

  .row strong {
    display: block;
    font-size: 1.05rem;
    overflow-wrap: anywhere;
  }

  .sub {
    display: block;
    margin-top: 2px;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .picked {
    margin-top: 10px;
  }

  .line {
    font-size: 1.25rem;
    font-weight: 800;
    line-height: 1.25;
  }

  .note {
    margin-top: 8px;
    font-size: 0.95rem;
    line-height: 1.4;
  }

  .note.lots {
    font-weight: 600;
  }

  .legend {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
  }

  .legend li {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 36px;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }

  .secondary {
    flex: 1 1 130px;
    min-height: 52px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 8px;
    white-space: nowrap;
    border: 2px solid var(--accent);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--accent);
    font-weight: 700;
    cursor: pointer;
  }

  .secondary:active {
    background: var(--surface-alt);
  }

  .wide {
    width: 100%;
    min-height: 52px;
    margin-top: 10px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    gap: 10px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 600;
    cursor: pointer;
  }

  .wide.plain {
    border-color: var(--line);
  }

  .wide:active {
    background: var(--surface-alt);
  }

  .muted.tight {
    margin-top: 2px;
  }

  .muted {
    margin-top: 10px;
    color: var(--text-muted);
    font-size: 0.9rem;
  }
</style>
