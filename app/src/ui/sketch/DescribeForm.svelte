<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  A lot from its deed or plat: the calls typed or pasted as they are on the
  paper. The text is kept as typed; "Check the lines" reads it back line by
  line on the next screen (CheckDescription.svelte).
-->
<script lang="ts">
  import Icon from '../Icon.svelte';
  import SketchNotice from './SketchNotice.svelte';
  import type { SketchUi } from './sketch-ui.svelte';

  interface Props {
    ui: SketchUi;
  }

  let { ui }: Props = $props();
</script>

<div class="form">
  <SketchNotice short />

  <label class="sk-field">
    <span>Name</span>
    <input type="text" bind:value={ui.name} placeholder="Such as the Miller farm, tract 2" autocomplete="off" autocapitalize="words" />
  </label>

  <label class="sk-field">
    <span>The lines of the deed or plat</span>
    <textarea
      bind:value={ui.text}
      rows="8"
      spellcheck="false"
      autocomplete="off"
      autocapitalize="characters"
      placeholder={"Type or paste them as written, such as:\nBeginning at the NW corner; thence N 89°30' E 660 feet; thence S 0°15' E 330 feet; ..."}
    ></textarea>
  </label>
  <p class="sk-muted hint">Each line needs a bearing and a distance. A new line starts at "thence", at a semicolon or on a new row.</p>

  <div class="sk-actions">
    <button class="sk-btn primary" disabled={!ui.text.trim()} onclick={() => ui.check()}><Icon name="check" />Check the lines</button>
  </div>
</div>

<style>
  .hint {
    margin-top: 6px;
  }

  .form > :global(.sk-notice:first-child) {
    margin-bottom: 4px;
  }
</style>
