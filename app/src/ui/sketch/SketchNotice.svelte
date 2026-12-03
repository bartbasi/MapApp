<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The notice that a sketch is not a survey, in the words of
  sketch/sketch-text.ts. In full on first use and in every sketch's panel;
  in one line where a sketch is made.
-->
<script lang="ts">
  import { NOTICE_SHORT, NOTICE_TEXT, NOTICE_TITLE, SURVEYOR_TEXT, sketchWhatText } from '../../sketch/sketch-text';
  import type { SketchSource } from '../../sketch/saved-sketch';
  import Icon from '../Icon.svelte';

  interface Props {
    /** The one-line form. */
    short?: boolean;
    /** For a sketch's panel: say what this sketch was drawn from. */
    kind?: SketchSource['kind'] | null;
  }

  let { short = false, kind = null }: Props = $props();
</script>

<div class="sk-notice" class:short role="note">
  <Icon name="caution" size={short ? 20 : 24} />
  <div>
    {#if short}
      <p>{NOTICE_SHORT}</p>
    {:else if kind}
      <p>{sketchWhatText(kind)}</p>
      <p>{SURVEYOR_TEXT}</p>
    {:else}
      <strong>{NOTICE_TITLE}</strong>
      {#each NOTICE_TEXT as line (line)}<p>{line}</p>{/each}
    {/if}
  </div>
</div>

<style>
  .short {
    padding: 8px 10px;
    font-size: 0.88rem;
    font-weight: 600;
  }
</style>
