<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The sketch tool's screens, inside the panel frame (Panel.svelte): a bottom
  sheet folded, beside the map unfolded. Which screen shows is the tool's
  state (sketch-ui.svelte.ts), so a fold or unfold keeps it. The question
  "Leave without saving?" stays at the top of the screen, where it is seen
  after a back press whatever the scroll.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { NOTICE_AGREE } from '../../sketch/sketch-text';
  import Icon from '../Icon.svelte';
  import { PageHeights, keyboardLikelyUp, keyboardOverlap } from '../search/keyboard';
  import CheckDescription from './CheckDescription.svelte';
  import DescribeForm from './DescribeForm.svelte';
  import PartForm from './PartForm.svelte';
  import ShapeForm from './ShapeForm.svelte';
  import SketchDetails from './SketchDetails.svelte';
  import SketchList from './SketchList.svelte';
  import SketchNotice from './SketchNotice.svelte';
  import type { SketchUi } from './sketch-ui.svelte';
  import './sketch.css';

  interface Props {
    ui: SketchUi;
  }

  let { ui }: Props = $props();

  let root: HTMLDivElement | undefined = $state();
  const viewing = $derived(ui.entry(ui.viewing));

  // A text box has the focus: the keyboard, as far as the page can tell
  // (search/keyboard.ts), and the part of the page it covers.
  const heights = new PageHeights();
  $effect(() => {
    const vv = window.visualViewport;
    const check = () => {
      const h = window.innerHeight;
      const tallest = heights.see(window.innerWidth, h);
      const overlap = vv ? keyboardOverlap(h, vv.height, vv.offsetTop) : 0;
      document.documentElement.style.setProperty('--keyboard', `${ui.focused ? overlap : 0}px`);
      ui.keyboardUp = keyboardLikelyUp({ focused: ui.focused, height: h, tallest, overlap });
      // The keyboard takes half the screen: keep the box being typed in, and the line typed last, in view.
      const el = document.activeElement;
      if (ui.focused && isTextBox(el) && root?.contains(el)) requestAnimationFrame(() => {
        // With the keyboard up the page is short. 'nearest' does nothing while
        // the box itself shows, which can leave the buttons under it below the
        // keyboard. So bring the box's foot up when there is no room under it.
        const box = el as HTMLElement;
        const room = window.innerHeight - box.getBoundingClientRect().bottom;
        box.scrollIntoView({ block: room < 72 ? 'end' : 'nearest' });
      });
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

  const isTextBox = (el: EventTarget | null) => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;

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

<div
  class="sk"
  bind:this={root}
  onfocusin={(e) => (ui.focused = isTextBox(e.target))}
  onfocusout={() => (ui.focused = false)}
>
  {#if ui.asking}
    <div class="sk-ask sticky" role="alertdialog" aria-label="Leave without saving?">
      <strong>Leave without saving?</strong>
      <p>What you typed here has not been saved and will be lost.</p>
      <div class="sk-actions">
        <button class="sk-btn primary" onclick={() => (ui.asking = null)}>Keep it</button>
        <button class="sk-btn danger" onclick={() => ui.discard()}>Leave it</button>
      </div>
    </div>
  {/if}

  {#if ui.screen === 'notice'}
    <SketchNotice />
    <p class="sk-muted gapped">You will see this once. Every sketch's panel says it again.</p>
    <div class="sk-actions">
      <button class="sk-btn primary wide" onclick={() => ui.agreeNotice()}><Icon name="check" />{NOTICE_AGREE}</button>
    </div>
  {:else if ui.screen === 'list'}
    <SketchList {ui} />
  {:else if ui.screen === 'new'}
    <p class="sk-lead">What do you have on paper?</p>
    <div class="kinds">
      <button class="kind" onclick={() => ui.startNew('shape')}>
        <Icon name="lot-size" size={30} />
        <span><strong>The lot's sizes</strong><span class="sub">A town lot such as 66 by 132, or four sides and a corner angle.</span></span>
      </button>
      <button class="kind" onclick={() => ui.startNew('description')}>
        <Icon name="deed" size={30} />
        <span><strong>Bearings and distances</strong><span class="sub">The lines of a deed or plat, such as N 89°30' E 660 feet, typed or pasted.</span></span>
      </button>
      <button class="kind" onclick={() => ui.startNew('part')}>
        <Icon name="section" size={30} />
        <span><strong>A part of a section</strong><span class="sub">Farmland such as the NW 1/4 of the SE 1/4, from four corners you can find.</span></span>
      </button>
    </div>
  {:else if ui.screen === 'shape'}
    <ShapeForm {ui} />
  {:else if ui.screen === 'describe'}
    <DescribeForm {ui} />
  {:else if ui.screen === 'check'}
    <CheckDescription {ui} />
  {:else if ui.screen === 'part'}
    <PartForm {ui} />
  {:else if ui.screen === 'view' && viewing}
    <SketchDetails {ui} sketch={viewing.sketch} />
  {/if}
</div>

<style>
  .sticky {
    position: sticky;
    top: -14px;
    z-index: 2;
    margin: -14px -16px 12px;
    border-radius: 0;
    border-width: 0 0 2px;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
  }

  .gapped {
    margin-top: 10px;
  }

  .kinds {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 10px;
  }

  .kind {
    min-height: 72px;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 12px;
    border: 2px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    text-align: left;
    cursor: pointer;
  }

  .kind:active {
    background: var(--surface-alt);
  }

  .kind strong {
    display: block;
    font-size: 1.08rem;
  }

  .sub {
    display: block;
    margin-top: 2px;
    color: var(--text-muted);
    font-size: 0.9rem;
    line-height: 1.3;
  }
</style>
