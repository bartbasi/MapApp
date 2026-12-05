<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The waypoint tool's screens, inside the panel frame (Panel.svelte): a
  bottom sheet folded, beside the map unfolded. Which screen shows is the
  tool's state (waypoints-ui.svelte.ts), so a fold or unfold keeps it. The
  question "Leave without saving?" stays at the top of the screen, where it
  is seen after a back press whatever the scroll. The keyboard is watched as
  the sketch tool watches it, so back closes it first and the box being
  typed in stays in view.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { displayName } from '../../waypoints/waypoint-text';
  import { PageHeights, keyboardLikelyUp, keyboardOverlap } from '../search/keyboard';
  import StoredPhoto from './StoredPhoto.svelte';
  import WaypointDetails from './WaypointDetails.svelte';
  import WaypointForm from './WaypointForm.svelte';
  import WaypointImport from './WaypointImport.svelte';
  import WaypointList from './WaypointList.svelte';
  import type { WaypointsUi } from './waypoints-ui.svelte';
  import type { PhoneAt } from './waypoint-words';
  import type { WindUi } from '../wind/wind-ui.svelte';
  import '../sketch/sketch.css';

  interface Props {
    ui: WaypointsUi;
    phone: PhoneAt | null;
    /** The wind section's state; null where the platform cannot ask for a forecast. */
    wind?: WindUi | null;
  }

  let { ui, phone, wind = null }: Props = $props();

  let root: HTMLDivElement | undefined = $state();
  const viewing = $derived(ui.entry(ui.viewing));
  /** The photo shown large: the form's while editing, else the open waypoint's. */
  const bigPhoto = $derived(ui.photoFrom === 'edit' ? (ui.draft?.photo ?? null) : (viewing?.photo ?? null));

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

  const isTextBox = (el: EventTarget | null) => el instanceof HTMLInputElement ? el.type === 'text' : el instanceof HTMLTextAreaElement;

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

<div class="sk wp" bind:this={root} onfocusin={(e) => (ui.focused = isTextBox(e.target))} onfocusout={() => (ui.focused = false)}>
  {#if ui.asking}
    <div class="sk-ask sticky" role="alertdialog" aria-label="Leave without saving?">
      <strong>Leave without saving?</strong>
      <p>{ui.isNew ? 'This waypoint has not been saved. It will be lost, with any photo taken for it.' : 'Your changes to this waypoint have not been saved and will be lost.'}</p>
      <div class="sk-actions">
        <button class="sk-btn primary" onclick={() => (ui.asking = null)}>Keep it</button>
        <button class="sk-btn danger" onclick={() => ui.discard()}>Leave it</button>
      </div>
    </div>
  {/if}

  {#if ui.screen === 'list'}
    <WaypointList {ui} {phone} />
  {:else if ui.screen === 'view' && viewing}
    <WaypointDetails {ui} w={viewing} {phone} {wind} />
  {:else if ui.screen === 'edit' && ui.draft}
    <WaypointForm {ui} />
  {:else if ui.screen === 'import' && ui.review}
    <WaypointImport {ui} review={ui.review} />
  {:else if ui.screen === 'photo' && bigPhoto}
    <StoredPhoto store={ui.photoStore()} id={bigPhoto.id} width={bigPhoto.width} height={bigPhoto.height} large alt={`Photo of ${viewing ? displayName(viewing) : 'the waypoint'}`} />
    <button class="sk-btn plain wide back" onclick={() => ui.back()}>Back</button>
  {/if}
</div>

<style>
  .sticky {
    position: sticky;
    top: -14px;
    z-index: 3;
    margin: -14px -16px 12px;
    border-radius: 0;
    border-width: 0 0 2px;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
  }

  .back {
    margin-top: 10px;
  }
</style>
