<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The read-back of a description, to check against the paper: how many
  lines were read; a notice, once, that the app can misread a deed and that
  every line is to be checked against the paper; whether it closes, the area against the area it states,
  and the line most likely typed wrong when it does not close; a drawing with
  numbered corners; then every line in plain form (number, direction,
  distance), beside a line any words with a number in them that the reader
  did not use and any mark it took for a degree sign, the lines that lead
  to the start marked, and each line that
  could not be read with the reason and its place in the text. Any line can
  be corrected here, and the description is read again at once.
-->
<script lang="ts">
  import { closureVerdict, findFaults } from '../../sketch/closure';
  import type { CallEntry } from '../../sketch/parse-description';
  import { sketchFigure } from '../../sketch/place-sketch';
  import {
    adjustedText,
    areaText,
    callNoteText,
    callPlainText,
    closureText,
    CHECK_PAPER_TEXT,
    COMMENCES_TEXT,
    faultText,
    FIX_FIRST_TEXT,
    readSummaryText,
    unreadableText,
  } from '../../sketch/sketch-text';
  import Icon from '../Icon.svelte';
  import FigureDiagram from './FigureDiagram.svelte';
  import type { SketchUi } from './sketch-ui.svelte';

  interface Props {
    ui: SketchUi;
  }

  let { ui }: Props = $props();

  const p = $derived(ui.parsed);
  const source = $derived(p.calls.length >= 2 ? { kind: 'description' as const, text: ui.text, calls: p.calls, ties: p.ties } : null);
  const fig = $derived(source ? sketchFigure(source) : null);
  const verdict = $derived(fig ? closureVerdict(fig.asWritten) : null);
  const callNumbers = $derived(p.entries.filter((e) => e.role === 'boundary' && e.call).map((e) => e.number));
  const faults = $derived(fig && (verdict === 'does-not-close' || verdict === 'closes-loosely') ? faultText(findFaults(p.calls), p.calls, callNumbers) : []);
  const tieCount = $derived(p.entries.filter((e) => e.role === 'tie').length);

  /** The entry being corrected, and the text in its box. */
  let fixing = $state<number | null>(null);
  let fixText = $state('');

  function startFix(e: CallEntry) {
    fixing = e.number;
    fixText = e.text;
  }

  function applyFix(e: CallEntry) {
    ui.fixCall(e.span, fixText);
    fixing = null;
  }

  /** The corner number at the start of a boundary line, as the drawing numbers them. */
  function cornerOf(e: CallEntry): number | null {
    if (e.role !== 'boundary' || !e.call) return null;
    const i = p.entries.filter((x) => x.role === 'boundary' && x.call).indexOf(e);
    return i < 0 ? null : i + 1;
  }
</script>

<div class="check">
  <p class="sk-lead">{readSummaryText(p)}</p>
  {#if p.entries.length > 0}<p class="sk-ask paper">{CHECK_PAPER_TEXT}</p>{/if}
  {#if p.unreadable.length > 0}
    <p class="sk-problem"><Icon name="caution" size={20} /><span>{FIX_FIRST_TEXT}</span></p>
  {/if}
  {#if p.commencesWithoutBeginning}<p class="sk-muted gapped">{COMMENCES_TEXT}</p>{/if}

  <!-- With a line unread the figure lacks that line: its closure, area and shape would mislead, so they wait until every line reads. -->
  {#if fig && verdict && p.unreadable.length === 0}
    <div class={verdict === 'does-not-close' ? 'sk-problem' : verdict === 'closes-loosely' ? 'sk-ask closes' : 'sk-good'}>
      <Icon name={verdict === 'does-not-close' ? 'caution' : 'check'} size={20} />
      <div>
        <p>{closureText(fig.asWritten.closure, verdict)}</p>
        {#each faults as line (line)}<p class="fault">{line}</p>{/each}
      </div>
    </div>
    {#each areaText((ui.descFigure === 'adjusted' ? fig.adjusted : fig.asWritten).areaSqFt, p.statedArea?.sqft ?? null) as line (line)}
      <p class="area">{line}</p>
    {/each}

    {#if verdict !== 'closes-well'}
      <h3>How to draw it</h3>
      <div class="sk-seg" role="group" aria-label="How to draw it">
        <button aria-pressed={ui.descFigure === 'as-written'} onclick={() => (ui.descFigure = 'as-written')}>As written, with its gap</button>
        <button aria-pressed={ui.descFigure === 'adjusted'} onclick={() => (ui.descFigure = 'adjusted')}>Adjusted so it closes</button>
      </div>
      {#if ui.descFigure === 'adjusted'}<p class="sk-muted gapped">{adjustedText(fig.asWritten.closure.gapFt)}</p>{/if}
    {/if}

    <div class="drawing"><FigureDiagram source={source!} figure={ui.descFigure} height={170} /></div>
    <p class="sk-muted center">North is up. Corner 1 is where line {callNumbers[0] ?? 1} starts.{#if tieCount > 0} C is where the description commences.{/if}</p>
  {/if}

  <h3>Each line, as read</h3>
  <ol class="calls" aria-label="Each line, as read">
    {#each p.entries as e (e.number)}
      <li class:bad={!!e.problem} class:tie={e.role === 'tie'}>
        <span class="num">{e.number}</span>
        <div class="body">
          {#if e.call}
            {@const plain = callPlainText(e.call)}
            <p class="plain"><strong>{plain.direction}</strong><span class="dist">{plain.distance}</span></p>
            {#if e.role === 'tie'}<p class="tag">Leads to the point of beginning. Not a side.</p>{:else if cornerOf(e) !== null}<p class="from">From corner {cornerOf(e)}</p>{/if}
            {#each e.call.notes as n, i (i)}<p class={n.kind === 'left-out' || n.kind === 'read-as-degree' ? 'note check-it' : 'note'}>{callNoteText(n)}</p>{/each}
            <p class="typed">“{e.text}”</p>
          {:else}
            <p class="why">{unreadableText(e)}</p>
          {/if}
          {#if fixing === e.number}
            <div class="fix">
              <label class="sk-field">
                <span>Line {e.number} as it should read</span>
                <input type="text" bind:value={fixText} autocomplete="off" spellcheck="false" autocapitalize="characters" />
              </label>
              <div class="sk-actions">
                <button class="sk-btn primary" onclick={() => applyFix(e)}>Use this</button>
                <button class="sk-btn plain" onclick={() => (fixing = null)}>Cancel</button>
              </div>
            </div>
          {:else}
            <button class="fix-btn" class:urgent={!!e.problem} onclick={() => startFix(e)}><Icon name="edit" size={20} />{e.problem ? 'Fix this line' : 'Correct'}</button>
          {/if}
        </div>
      </li>
    {/each}
  </ol>

  {#if p.ignored.length > 0}
    <h3>Text not read as a line</h3>
    <ul class="ignored">
      {#each p.ignored as piece (piece.span.start)}<li>“{piece.text}”</li>{/each}
    </ul>
  {/if}

  <div class="sk-actions">
    <button class="sk-btn primary" disabled={!ui.descriptionReady} onclick={() => ui.placeFromForm()}><Icon name="place" />Place it on the map</button>
    <button class="sk-btn" disabled={!ui.descriptionReady} onclick={() => void ui.saveForLater()}>Save for later</button>
    <button class="sk-btn plain" onclick={() => (ui.screen = 'describe')}><Icon name="edit" />Change the text</button>
  </div>
</div>

<style>
  .gapped {
    margin-top: 8px;
  }

  .closes {
    display: flex;
    gap: 8px;
    font-weight: 600;
  }

  .fault {
    margin-top: 6px;
  }

  .area {
    margin-top: 8px;
    font-weight: 600;
  }

  .drawing {
    margin-top: 12px;
  }

  .center {
    text-align: center;
    margin-top: 4px;
  }

  .calls {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .calls li {
    display: flex;
    gap: 10px;
    padding: 10px 0;
  }

  .calls li + li {
    border-top: 1px solid var(--line);
  }

  .num {
    flex: none;
    width: 34px;
    height: 34px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--surface-alt);
    border: 2px solid var(--line-strong);
    font-weight: 800;
  }

  .bad .num {
    background: #fbe9e7;
    border-color: #a3261b;
    color: #7a1c12;
  }

  .tie .num {
    border-style: dashed;
  }

  .body {
    flex: 1;
    min-width: 0;
  }

  .plain {
    display: flex;
    flex-wrap: wrap;
    gap: 0 12px;
    font-size: 1.08rem;
    line-height: 1.3;
  }

  .dist {
    font-weight: 700;
  }

  .tag {
    margin-top: 2px;
    font-weight: 700;
    font-size: 0.9rem;
  }

  .from,
  .note,
  .typed {
    margin-top: 2px;
    color: var(--text-muted);
    font-size: 0.88rem;
  }

  .typed {
    overflow-wrap: anywhere;
  }

  .paper {
    margin-top: 8px;
    font-weight: 600;
  }

  /* Words the reader left out or a mark it took for a degree sign: to be checked, so not muted. */
  .note.check-it {
    color: var(--text);
    font-weight: 600;
    border-left: 3px solid var(--line-strong);
    padding-left: 8px;
    overflow-wrap: anywhere;
  }

  .why {
    color: #7a1c12;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .fix-btn {
    margin-top: 6px;
    min-height: 48px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 12px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    font-weight: 600;
    cursor: pointer;
  }

  .fix-btn.urgent {
    border: 2px solid #a3261b;
    color: #7a1c12;
    font-weight: 700;
  }

  .ignored {
    margin: 0;
    padding-left: 18px;
    color: var(--text-muted);
    font-size: 0.9rem;
    overflow-wrap: anywhere;
  }
</style>
