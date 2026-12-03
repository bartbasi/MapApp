<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The picked address's name on the map, under the base view switch, while
  the search screen is closed: a tap opens the result again and brings the
  map back to it, and the cross clears the mark. The mark stays on the map
  until this cross, or the screen's own clear button, is pressed (D39).
-->
<script lang="ts">
  import Icon from '../Icon.svelte';
  import AddressMarkSwatch from './AddressMarkSwatch.svelte';

  interface Props {
    label: string;
    placement: 'block' | 'street';
    onOpen: () => void;
    onClear: () => void;
  }

  let { label, placement, onOpen, onClear }: Props = $props();
</script>

<div class="chip">
  <button class="name" onclick={onOpen} aria-label={`${label}. Open the result`}>
    <AddressMarkSwatch kind={placement === 'block' ? 'spot' : 'street'} size={26} />
    <span>{label}</span>
  </button>
  <button class="clear" onclick={onClear} aria-label="Clear the address mark"><Icon name="close" size={22} /></button>
</div>

<style>
  .chip {
    display: flex;
    align-items: center;
    max-width: 100%;
    min-height: 52px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow);
    pointer-events: auto;
  }

  .name {
    flex: 1;
    min-width: 0;
    min-height: 52px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 4px 0 10px;
    border: 0;
    background: transparent;
    font-weight: 700;
    text-align: left;
    cursor: pointer;
  }

  /* Two lines at most, so the whole address usually shows on the folded screen. */
  .name span {
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    line-height: 1.2;
    padding: 4px 0;
  }

  .clear {
    flex: none;
    width: var(--touch);
    height: var(--touch);
    margin-right: 2px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: var(--surface-alt);
    cursor: pointer;
  }
</style>
