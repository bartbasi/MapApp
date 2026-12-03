<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A part of a section, built by picking, never by typing: first a part of
  the section, then a part of that, and so on, written back as a deed writes
  it ("NW 1/4 of the SE 1/4") beside a drawing of the section with the part
  filled in. Then which four corners the user will mark: the section's, or
  those of a larger part he can find. Halves and quarters only (D41).
-->
<script lang="ts">
  import type { AliquotStep } from '../../sketch/aliquot';
  import { MAX_PART_STEPS, PART_CHOICES } from '../../sketch/sketch-forms';
  import { ALIQUOT_TEXT, partText } from '../../sketch/sketch-text';
  import Icon from '../Icon.svelte';
  import PartDiagram from './PartDiagram.svelte';
  import SketchNotice from './SketchNotice.svelte';
  import type { SketchUi } from './sketch-ui.svelte';

  interface Props {
    ui: SketchUi;
  }

  let { ui }: Props = $props();

  const steps = $derived(ui.partSteps);
  const label = (s: AliquotStep) => partText([s]);
  const of = $derived(steps.length === 0 ? 'the section' : `the ${partText(steps)}`);
  /** The tracts whose corners can be marked: the section, and each larger part on the way down. */
  const tracts = $derived(steps.slice(0, -1).map((_, i) => i + 1));
</script>

<div class="form">
  <SketchNotice short />

  <label class="sk-field">
    <span>Name</span>
    <input type="text" bind:value={ui.name} placeholder="Such as Section 12, the back forty" autocomplete="off" autocapitalize="words" />
  </label>

  <h3>The part</h3>
  <div class="picked">
    <PartDiagram {steps} size={124} />
    <div class="what">
      <p class="sk-lead big">{steps.length === 0 ? 'The whole section' : partText(steps)}</p>
      {#if steps.length > 0}<p class="sk-muted">of the section</p>{/if}
    </div>
  </div>

  {#if steps.length < MAX_PART_STEPS}
    <p class="ask">Pick a part of {of}:</p>
    <div class="choices" role="group" aria-label={`Parts of ${of}`}>
      {#each PART_CHOICES as c (label(c))}
        <button onclick={() => ui.pickPart(c)}>{label(c)}</button>
      {/each}
    </div>
  {/if}
  {#if steps.length > 0}
    <div class="sk-actions">
      <button class="sk-btn plain" onclick={() => ui.undoPart()}><Icon name="undo" />Take back the last pick</button>
    </div>
  {/if}

  {#if steps.length > 0}
    <h3>The corners you will mark</h3>
    <p class="sk-muted">Mark four corners you can find, such as road crossings on the section lines. Whose corners are they?</p>
    <div class="sk-seg tracts" role="group" aria-label="Whose corners you will mark">
      <button aria-pressed={ui.partOuter === 0} onclick={() => (ui.partOuter = 0)}>The section's</button>
      {#each tracts as n (n)}
        <button aria-pressed={ui.partOuter === n} onclick={() => (ui.partOuter = n)}>The {partText(steps.slice(0, n))}'s</button>
      {/each}
    </div>
    <p class="sk-muted limits">{ALIQUOT_TEXT}</p>
  {/if}

  <div class="sk-actions">
    <button class="sk-btn primary" disabled={steps.length === 0} onclick={() => ui.placeFromForm()}><Icon name="place" />Mark the four corners</button>
  </div>
</div>

<style>
  .form > :global(.sk-notice:first-child) {
    margin-bottom: 4px;
  }

  .picked {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .big {
    font-size: 1.3rem;
  }

  .ask {
    margin-top: 12px;
    font-weight: 700;
  }

  .choices {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
    margin-top: 6px;
  }

  .choices button {
    min-height: 52px;
    border: 2px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  .choices button:active {
    background: var(--surface-alt);
  }

  .tracts {
    flex-wrap: wrap;
  }

  .tracts button {
    flex: 1 1 120px;
  }

  .limits {
    margin-top: 10px;
  }
</style>
