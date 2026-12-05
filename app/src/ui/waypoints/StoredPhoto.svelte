<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A stored photo (platform/photos.ts), read from the photo store and shown
  through a blob URL. The URL is let go as soon as the photo is no longer
  shown, or another photo takes its place. With `onOpen` the photo is a
  button that shows it larger.
-->
<script lang="ts">
  import type { PhotoStore } from '../../platform/photos';

  interface Props {
    store: PhotoStore;
    id: string;
    alt: string;
    width: number;
    height: number;
    large?: boolean;
    onOpen?: () => void;
  }

  let { store, id, alt, width, height, large = false, onOpen }: Props = $props();

  let url = $state<string | null>(null);
  let missing = $state(false);

  $effect(() => {
    const want = id;
    let live = true;
    let made: string | null = null;
    missing = false;
    url = null;
    store
      .get(want)
      .then((bytes) => {
        if (!live) return;
        if (!bytes) {
          missing = true;
          return;
        }
        made = URL.createObjectURL(new Blob([bytes.slice()], { type: 'image/jpeg' }));
        url = made;
      })
      .catch((e) => {
        console.warn(`photo ${want} could not be read:`, e);
        if (live) missing = true;
      });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  });
</script>

{#if missing}
  <p class="missing">The photo could not be found on this phone.</p>
{:else if onOpen}
  <button class="frame" class:large onclick={onOpen} aria-label="Show the photo larger" style:aspect-ratio={`${width} / ${height}`}>
    {#if url}<img src={url} {alt} />{/if}
  </button>
{:else}
  <div class="frame" class:large style:aspect-ratio={`${width} / ${height}`}>
    {#if url}<img src={url} {alt} />{/if}
  </div>
{/if}

<style>
  .frame {
    display: block;
    width: 100%;
    max-height: 190px;
    padding: 0;
    border: 1px solid var(--line-strong);
    border-radius: 10px;
    background: var(--surface-alt);
    overflow: hidden;
    cursor: pointer;
  }

  div.frame {
    cursor: default;
  }

  .frame.large {
    max-height: none;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .missing {
    margin: 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--surface-alt);
    color: var(--text-muted);
    font-size: 0.92rem;
  }
</style>
