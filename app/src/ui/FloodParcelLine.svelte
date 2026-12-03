<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The one sentence about the whole tapped parcel and FEMA's flood map
  (flood/parcel-flood.ts), shown in the parcel's part of the panel just
  under its owner, acreage and parcel ID. A high-risk finding has a heavy
  solid edge; the others a plain one; a check still running a dashed one.
-->
<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    line: { text: string; high: boolean; pending: boolean };
  }

  let { line }: Props = $props();
</script>

<p class="flood-parcel" class:high={line.high} class:pending={line.pending} aria-live="polite">
  <Icon name="flood" size={24} />
  <span><strong>Flood zones.</strong> {line.text}</span>
</p>

<style>
  .flood-parcel {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    margin: 14px 0 0;
    padding: 10px 12px;
    border-radius: var(--radius);
    border: 2px solid var(--line-strong);
    background: var(--surface-alt);
    line-height: 1.35;
  }

  .flood-parcel.high {
    border: 4px solid #07335c;
    background: #e3f0fb;
    color: #0a1e33;
  }

  .flood-parcel.pending {
    border-style: dashed;
    color: var(--text-muted);
  }
</style>
