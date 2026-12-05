<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The Tracks panel (D46), inside the panel frame: the list, a track's panel,
  and the form for its name, notes and color. Which screen shows is the
  tool's state (tracks-ui.svelte.ts), so a fold or unfold keeps it. The
  keyboard is watched as the waypoint screens watch it, so back closes it
  first and the box being typed in stays in view.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { BACKGROUND_NOTE, FOREGROUND_ONLY_NOTE, trackDisplayName } from '../../tracks/track-text';
  import { WAYPOINT_COLORS } from '../../waypoints/waypoint';
  import { pinFill } from '../../waypoints/waypoint-features';
  import Icon from '../Icon.svelte';
  import { PageHeights, keyboardLikelyUp, keyboardOverlap } from '../search/keyboard';
  import { fieldNote } from '../waypoints/waypoint-form';
  import { deleteQuestion } from '../waypoints/waypoint-words';
  import TrackBar from './TrackBar.svelte';
  import { ACTIVE_NO_DELETE, EMPTY_TEXT, EXPORT_HINT, NOT_KEPT_TEXT, NO_POINTS_TEXT, cutOffCount, cutOffText, pointsText, recordedText, trackDistanceShort, trackDistanceText, trackTimeText } from './track-words';
  import type { TracksUi } from './tracks-ui.svelte';
  import '../sketch/sketch.css';

  interface Props {
    ui: TracksUi;
    /** Turns the position on, the same way the locate button does. */
    onTurnOnPosition: () => void;
    /** Opens the phone's location settings, where the platform can. */
    onOpenLocationSettings: (() => void) | null;
  }

  let { ui, onTurnOnPosition, onOpenLocationSettings }: Props = $props();

  let root: HTMLDivElement | undefined = $state();
  let fileInput: HTMLInputElement | undefined = $state();
  const t = $derived(ui.entry(ui.viewing));
  const recordedBefore = $derived(ui.tracks.some((x) => x.origin === 'recorded'));
  const nameNote = $derived(fieldNote('name', ui.form.name));
  const notesNote = $derived(fieldNote('notes', ui.form.notes));
  const fits = $derived(!nameNote?.over && !notesNote?.over);

  const COLOR_NAME: Record<string, string> = { red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', blue: 'Blue', purple: 'Purple', pink: 'Pink', white: 'White' };

  function inView(el: HTMLElement) {
    requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  function picked(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (file) ui.readFile(file);
  }

  const heights = new PageHeights();
  $effect(() => {
    const vv = window.visualViewport;
    const check = () => {
      const h = window.innerHeight;
      const tallest = heights.see(window.innerWidth, h);
      const overlap = vv ? keyboardOverlap(h, vv.height, vv.offsetTop) : 0;
      document.documentElement.style.setProperty('--keyboard', `${ui.focused ? overlap : 0}px`);
      ui.keyboardUp = keyboardLikelyUp({ focused: ui.focused, height: h, tallest, overlap });
      const el = document.activeElement;
      if (ui.focused && isTextBox(el) && root?.contains(el)) {
        requestAnimationFrame(() => {
          const box = el as HTMLElement;
          const room = window.innerHeight - box.getBoundingClientRect().bottom;
          box.scrollIntoView({ block: room < 72 ? 'end' : 'nearest' });
        });
      }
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

  const isTextBox = (el: EventTarget | null) => (el instanceof HTMLInputElement ? el.type === 'text' : el instanceof HTMLTextAreaElement);

  onMount(() => {
    const close = () => {
      const el = document.activeElement;
      if (isTextBox(el)) (el as HTMLElement).blur();
    };
    ui.closeKeyboard = close;
    return () => {
      if (ui.closeKeyboard === close) ui.closeKeyboard = null;
      ui.focused = false;
      ui.keyboardUp = false;
    };
  });

  // A new screen starts at its top.
  $effect(() => {
    void ui.screen;
    root?.closest('.body')?.scrollTo({ top: 0 });
  });
</script>

{#snippet swatch(color: string)}
  <span class="swatch" style:--c={color} aria-hidden="true"></span>
{/snippet}

{#snippet problemBox()}
  {#if ui.problem}
    <div class="sk-problem col" role="alert">
      <p class="row-text"><Icon name="caution" size={20} /><span>{ui.problem.text}</span></p>
      {#if ui.problem.needsPosition}
        <div class="two">
          <button class="sk-btn" onclick={onTurnOnPosition}><Icon name="locate" />Turn on my position</button>
          {#if ui.problem.locationOff && onOpenLocationSettings}<button class="sk-btn" onclick={onOpenLocationSettings}>Location settings</button>{/if}
        </div>
      {/if}
    </div>
  {/if}
{/snippet}

<div class="sk trk" bind:this={root} onfocusin={(e) => (ui.focused = isTextBox(e.target))} onfocusout={() => (ui.focused = false)}>
  {#if ui.asking}
    <div class="sk-ask sticky" role="alertdialog" aria-label="Leave without saving?">
      <strong>Leave without saving?</strong>
      <p>Your changes to this track's name, notes and color have not been saved and will be lost. The track itself is kept.</p>
      <div class="sk-actions">
        <button class="sk-btn primary" onclick={() => (ui.asking = null)}>Keep them</button>
        <button class="sk-btn danger" onclick={() => ui.discard()}>Leave them</button>
      </div>
    </div>
  {/if}

  {#if ui.screen === 'list'}
    {#if !ui.background}
      <p class="sk-muted first">{FOREGROUND_ONLY_NOTE}</p>
    {:else if !ui.keeps}
      <p class="sk-problem first"><Icon name="caution" size={20} /><span>{NOT_KEPT_TEXT}</span></p>
    {/if}
    {#if ui.storeProblem}<p class="sk-problem"><Icon name="caution" size={20} /><span>{ui.storeProblem}</span></p>{/if}
    {#if ui.flash}<p class="sk-good" role="status"><Icon name="check" size={20} /><span>{ui.flash}</span></p>{/if}
    {@render problemBox()}

    {#if ui.activeId}
      <div class="live"><TrackBar {ui} inPanel /></div>
      <button class="sk-btn plain wide" onclick={() => ui.openTrack(ui.activeId!)}>Open the track being recorded</button>
    {:else}
      {#if ui.background && !recordedBefore}<p class="sk-notice note">{BACKGROUND_NOTE}</p>{/if}
      <button class="sk-btn primary wide start" disabled={ui.busy} onclick={() => void ui.startRecording()}><Icon name="record" />Start recording</button>
    {/if}

    {#if ui.loaded && ui.entries.length === 0}<p class="empty">{EMPTY_TEXT}</p>{/if}

    {#if ui.entries.length > 0}
      <ul class="rows" aria-label="Your tracks">
        {#each ui.entries as e (e.id)}
          <li>
            {#if e.ok}
              {@const tr = e.track}
              {@const st = ui.statsOf(tr.id)}
              {@const time = trackTimeText(st)}
              <button class="head" onclick={() => ui.openTrack(tr.id)}>
                {@render swatch(pinFill(tr.color))}
                <span class="text">
                  <strong>{trackDisplayName(tr)}</strong>
                  <span class="sub">
                    {#if ui.isActive(tr.id)}<span class="mark">{ui.status.state === 'recording' ? 'Recording' : 'Paused'}</span>{/if}
                    {st ? trackDistanceShort(st.distanceM) : 'Not read yet'}{time ? `, ${time}` : ''}{ui.isHidden(tr.id) ? ', hidden on the map' : ''}
                  </span>
                </span>
                <Icon name="chevron" />
              </button>
            {:else}
              <div class="head bad">
                <Icon name="caution" />
                <span class="text">
                  <strong>A track that cannot be read</strong>
                  <span class="sub">It was saved in a form this version of the app cannot read. It can only be deleted.</span>
                </span>
              </div>
              {#if ui.confirmDelete === e.id}
                <div class="sk-ask" use:inView role="group" aria-label="Delete the track that cannot be read">
                  <strong>{deleteQuestion('this track')}</strong>
                  <div class="sk-actions">
                    <button class="sk-btn danger solid" onclick={() => void ui.remove(e.id)}><Icon name="trash" />Delete</button>
                    <button class="sk-btn plain" onclick={() => (ui.confirmDelete = null)}>Keep it</button>
                  </div>
                </div>
              {:else}
                <button class="sk-btn danger del-row" onclick={() => (ui.confirmDelete = e.id)}><Icon name="trash" />Delete</button>
              {/if}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}

    <h3>Files</h3>
    {#if ui.fileProblem}<p class="sk-problem"><Icon name="caution" size={20} /><span>{ui.fileProblem}</span></p>{/if}
    <button class="sk-btn plain wide" onclick={() => fileInput?.click()}><Icon name="file-open" />Read from a file</button>
    <p class="sk-muted note">A GPX or GeoJSON file from this app or another program, with tracks, waypoints or both. You see what it would add before anything is kept.</p>
    <p class="sk-muted note">{EXPORT_HINT}</p>
    <input class="hidden" type="file" bind:this={fileInput} onchange={picked} tabindex="-1" aria-hidden="true" />
  {:else if ui.screen === 'view' && t}
    {@const st = ui.statsOf(t.id)}
    {@const time = trackTimeText(st)}
    {@const active = ui.isActive(t.id)}
    {@const hidden = ui.isHidden(t.id)}
    {#if active}<div class="live first"><TrackBar {ui} inPanel /></div>{/if}
    <div class="figs">
      {@render swatch(pinFill(t.color))}
      <div>
        <p class="sk-lead">{st ? trackDistanceText(st.distanceM) : 'Reading the track.'}</p>
        {#if time}<p class="far">{time} of recording, pauses left out</p>{/if}
      </div>
    </div>
    {#if st && st.points === 0}<p class="sk-muted gapped">{NO_POINTS_TEXT}</p>{/if}
    {#if !ui.shown}<p class="sk-muted gapped">Tracks are hidden on the map. This one shows while its panel is open. Turn them on in Layers.</p>{/if}
    {@render problemBox()}

    {#if ui.confirmDelete === t.id}
      <div class="sk-ask" use:inView role="group" aria-label={`Delete ${trackDisplayName(t)}`}>
        <strong>{deleteQuestion(trackDisplayName(t))}</strong>
        <p class="sk-muted">This cannot be undone.</p>
        <div class="sk-actions">
          <button class="sk-btn danger solid" onclick={() => void ui.remove(t.id)}><Icon name="trash" />Delete</button>
          <button class="sk-btn plain" onclick={() => (ui.confirmDelete = null)}>Keep it</button>
        </div>
      </div>
    {:else}
      <div class="acts">
        <button onclick={() => ui.edit()}><Icon name="edit" /><span>Name, notes, color</span></button>
        <button onclick={() => void ui.showOnMap(t.id)}><Icon name="show-area" /><span>Show on the map</span></button>
        <button onclick={() => ui.setHidden(t.id, !hidden)}><Icon name={hidden ? 'shown' : 'hidden'} /><span>{hidden ? 'Show on the map again' : 'Hide on the map'}</span></button>
        {#if ui.fileSaver}
          <button disabled={active} onclick={() => void ui.exportTrack(t.id)}><Icon name="file-save" /><span>Save to a file (GPX)</span></button>
        {/if}
        {#if !active}<button class="del" onclick={() => (ui.confirmDelete = t.id)}><Icon name="trash" /><span>Delete</span></button>{/if}
      </div>
    {/if}
    {#if active}<p class="sk-muted gapped">{ACTIVE_NO_DELETE} A file can be saved once it is stopped.</p>{/if}
    {#if ui.flash}<p class="sk-good" role="status"><Icon name="check" size={20} /><span>{ui.flash}</span></p>{/if}
    {#if ui.fileNote?.saved}<p class="sk-good" role="status"><Icon name="check" size={20} /><span>{ui.fileNote.text}</span></p>
    {:else if ui.fileNote}<p class="sk-note" role="status"><Icon name="info" size={20} /><span>{ui.fileNote.text}</span></p>{/if}
    {#if ui.fileProblem}<p class="sk-problem"><Icon name="caution" size={20} /><span>{ui.fileProblem}</span></p>{/if}
    {#if ui.storeProblem}<p class="sk-problem"><Icon name="caution" size={20} /><span>{ui.storeProblem}</span></p>{/if}

    {#if t.notes}
      <h3>Notes</h3>
      <p class="notes">{t.notes}</p>
    {/if}
    <h3>About this track</h3>
    <p class="line">{recordedText(t, st)}</p>
    {#if st}<p class="line">{pointsText(st.points)}{hidden ? '. Hidden on the map.' : '.'}</p>{/if}
    {#if cutOffText(cutOffCount(ui.runsOf(t.id) ?? [], active))}<p class="line">{cutOffText(cutOffCount(ui.runsOf(t.id) ?? [], active))}</p>{/if}
  {:else if ui.screen === 'edit' && t}
    {#if ui.flash}<p class="sk-good first" role="status"><Icon name="check" size={20} /><span>{ui.flash}</span></p>{/if}
    {#if ui.saveProblem}<p class="sk-problem first" role="alert"><Icon name="caution" size={20} /><span>{ui.saveProblem}</span></p>{/if}
    <label class="sk-field" class:bad={nameNote?.over}>
      <span>Name <em>(you can leave it empty)</em></span>
      <input type="text" bind:value={ui.form.name} autocomplete="off" enterkeyhint="done" placeholder={trackDisplayName({ ...t, name: '' })} />
      {#if nameNote}<p class:sk-error={nameNote.over} class="count">{nameNote.text}</p>{/if}
    </label>
    <h3>Color</h3>
    <div class="colors" role="radiogroup" aria-label="Color">
      {#each WAYPOINT_COLORS as c (c)}
        <button role="radio" aria-checked={ui.form.color === c} aria-label={COLOR_NAME[c]} onclick={() => (ui.form.color = c)}>
          <span class="dotc" style:background={pinFill(c)}></span>
        </button>
      {/each}
    </div>
    <label class="sk-field" class:bad={notesNote?.over}>
      <span>Notes</span>
      <textarea bind:value={ui.form.notes} rows="4" placeholder="Such as whose property it was, or what the line follows"></textarea>
      {#if notesNote}<p class:sk-error={notesNote.over} class="count">{notesNote.text}</p>{/if}
    </label>
    <div class="foot">
      {#if !fits}<p class="sk-error why">Shorten the text marked in red to save.</p>{/if}
      <div class="two">
        <button class="sk-btn primary" disabled={!fits || ui.saving} onclick={() => void ui.saveForm()}><Icon name="check" />{ui.saving ? 'Saving' : 'Save'}</button>
        <button class="sk-btn plain" disabled={ui.saving} onclick={() => (ui.dirty ? (ui.asking = 'discard') : ui.discard())}>Cancel</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .first {
    margin: 0 0 10px;
  }

  .col {
    flex-direction: column;
  }

  .row-text {
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }

  .note {
    margin-top: 6px;
  }

  .start {
    margin-top: 10px;
  }

  .live {
    margin-top: 4px;
  }

  .live + .sk-btn {
    margin-top: 8px;
  }

  .empty {
    margin-top: 12px;
    line-height: 1.4;
  }

  .swatch {
    flex: none;
    width: 36px;
    height: 14px;
    border-radius: 7px;
    background: var(--c);
    box-shadow: 0 0 0 2px #14130f;
  }

  .rows {
    list-style: none;
    margin: 12px 0 0;
    padding: 0;
  }

  .rows > li {
    padding: 6px 0;
  }

  .rows > li + li {
    border-top: 1px solid var(--line);
  }

  .head {
    width: 100%;
    min-height: 60px;
    display: flex;
    align-items: center;
    gap: 12px;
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

  .mark {
    display: inline-block;
    margin-right: 6px;
    padding: 0 6px;
    border-radius: 6px;
    background: #c0261b;
    color: #ffffff;
    font-weight: 700;
    font-size: 0.82rem;
  }

  .bad .sub {
    color: #7a1c12;
  }

  .del-row {
    margin: 4px 0 4px auto;
  }

  .figs {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 4px;
  }

  .far {
    margin-top: 2px;
    color: var(--text-muted);
  }

  .gapped {
    margin-top: 8px;
  }

  .acts {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    margin-top: 12px;
  }

  .acts button {
    min-height: 60px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 4px 2px;
    border: 0;
    border-radius: var(--radius);
    background: var(--surface-alt);
    font-size: 0.82rem;
    font-weight: 700;
    line-height: 1.1;
    text-align: center;
    cursor: pointer;
  }

  .acts button:disabled {
    opacity: 0.5;
  }

  .acts button.del {
    color: #8a1d12;
  }

  .notes {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    line-height: 1.4;
  }

  .line {
    margin-top: 4px;
  }

  em {
    font-style: normal;
    font-weight: 400;
    color: var(--text-muted);
  }

  .count {
    margin-top: 4px;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .colors {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 4px;
  }

  .colors button {
    min-height: 48px;
    display: grid;
    place-items: center;
    padding: 0;
    border: 2px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    cursor: pointer;
  }

  .colors button[aria-checked='true'] {
    border-color: var(--accent);
    background: var(--surface-alt);
  }

  .dotc {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 2.5px solid #ffffff;
    box-shadow: 0 0 0 1.5px #14130f;
  }

  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 8px;
  }

  .two .sk-btn {
    padding: 0 8px;
  }

  .foot {
    position: sticky;
    bottom: calc(-20px - var(--inset-bottom));
    z-index: 2;
    margin: 16px -16px calc(-20px - var(--inset-bottom));
    padding: 2px 16px calc(12px + var(--inset-bottom));
    background: var(--surface);
    border-top: 1px solid var(--line);
    box-shadow: 0 -4px 10px rgba(0, 0, 0, 0.08);
  }

  .why {
    margin-top: 8px;
    color: #8a1d12;
    font-weight: 600;
  }

  .sticky {
    position: sticky;
    top: -14px;
    z-index: 3;
    margin: -14px -16px 12px;
    border-radius: 0;
    border-width: 0 0 2px;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
  }

  .hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }
</style>
