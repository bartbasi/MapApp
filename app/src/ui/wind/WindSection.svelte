<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The Wind section of a waypoint's panel (wind-ui.svelte.ts). From the top:
  the question asked before the first forecast ever, a failure or a warning
  that the forecast is old or for another spot, the wind now, the good winds
  for this spot with the compass to mark them, the hours ahead by day, and
  where the forecast is from with its age. Nothing is fetched until the user
  taps a button. The hours flow in the panel's own scroll, so there is one
  scroll and nothing to get stuck in.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Waypoint } from '../../waypoints/waypoint';
  import { LIGHT_WIND_NOTE, WIND_PRIVACY_NOTE, failureText, goodWindsText } from '../../wind/wind-text';
  import Icon from '../Icon.svelte';
  import RatingMark from './RatingMark.svelte';
  import WindArrow from './WindArrow.svelte';
  import WindCompass from './WindCompass.svelte';
  import type { WindUi } from './wind-ui.svelte';
  import { FIRST_HOURS, forecastView, groupByDay, rowArrowDeg } from './wind-view';
  import {
    ALL_OVER_TEXT,
    CANCEL_MARKS,
    CHANGE_MARKS_BUTTON,
    CLEAR_MARKS,
    COMPASS_HELP,
    FEWER_HOURS,
    GETTING,
    GET_AGAIN,
    GET_FORECAST,
    GOOD_WINDS_TITLE,
    KEEP_PROBLEM_TEXT,
    MARKS_PROBLEM_TEXT,
    MARK_BUTTON,
    MOVED_TEXT,
    NOTE_NO,
    NOTE_QUESTION,
    NOTE_YES,
    NO_FORECAST_TEXT,
    SAVE_MARKS,
    STAND_INVITE_TEXT,
    STAND_RULE_TEXT,
    WIND_NAMING_TEXT,
    WIND_TITLE,
    arrowLabel,
    invitesMarks,
    moreHoursText,
    nowLabel,
    staleText,
  } from './wind-words';

  interface Props {
    wind: WindUi;
    w: Waypoint;
  }

  let { wind, w }: Props = $props();

  // The saved forecast is read from the phone when the panel opens. Nothing is sent.
  $effect(() => {
    const id = w.id;
    untrack(() => void wind.open(id));
  });

  // The hours move on while the panel is open.
  $effect(() => {
    const timer = setInterval(() => wind.tick(), 60_000);
    return () => clearInterval(timer);
  });

  /** A question opened in place is brought into view, so its buttons are not below the fold. */
  function inView(el: HTMLElement) {
    requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  const saved = $derived(wind.saved[w.id]);
  const view = $derived(saved ? forecastView(saved, w.at, w.goodWinds, wind.nowMs) : null);
  const busy = $derived(wind.busy.includes(w.id));
  const failure = $derived(wind.failures[w.id] ?? null);
  const marking = $derived(wind.marking?.id === w.id ? wind.marking : null);
  const allHours = $derived(wind.allHoursFor === w.id);
  const groups = $derived(view ? groupByDay(allHours ? view.rows : view.rows.slice(0, FIRST_HOURS)) : []);
  const invite = $derived(invitesMarks(w.type, w.goodWinds.length));
  const warning = $derived(view ? (view.moved ? MOVED_TEXT : view.allOver ? ALL_OVER_TEXT : view.stale ? staleText(view.ageMs) : '') : '');
</script>

<section class="wind" aria-label={WIND_TITLE}>
  <h3>{WIND_TITLE}</h3>

  {#if wind.askingFor === w.id}
    <div class="sk-ask note" use:inView role="group" aria-label={NOTE_QUESTION}>
      <strong>{NOTE_QUESTION}</strong>
      <p>{WIND_PRIVACY_NOTE}</p>
      <div class="sk-actions">
        <button class="sk-btn primary" onclick={() => void wind.confirmNote()}>{NOTE_YES}</button>
        <button class="sk-btn plain" onclick={() => wind.declineNote()}>{NOTE_NO}</button>
      </div>
    </div>
  {/if}

  {#if failure}<p class="sk-problem" role="alert"><Icon name="caution" size={20} /><span>{failureText(failure, !!saved)}</span></p>{/if}
  {#if wind.notKept[w.id]}<p class="sk-note"><Icon name="info" size={20} /><span>{KEEP_PROBLEM_TEXT}</span></p>{/if}

  {#if saved === null}
    <p class="intro">{NO_FORECAST_TEXT}</p>
    <button class="sk-btn primary wide get" disabled={busy || wind.askingFor === w.id} aria-busy={busy} onclick={() => void wind.fetch(w.id)}>
      {#if busy}<Icon name="clock" />{GETTING}{:else}{GET_FORECAST}{/if}
    </button>
  {:else if view}
    {#if warning}
      <div class="warn" role="status">
        <Icon name="clock" size={20} />
        <p>{warning}</p>
      </div>
      <button class="sk-btn primary wide get" disabled={busy || wind.askingFor === w.id} aria-busy={busy} onclick={() => void wind.fetch(w.id)}>
        {#if busy}<Icon name="clock" />{GETTING}{:else}<Icon name="retry" />{GET_AGAIN}{/if}
      </button>
    {/if}
    {#if view.now}
      <div class="now">
        <WindArrow toDeg={view.now.toDeg} size={52} label={arrowLabel(view.now.from, view.now.toWords)} />
        <div class="now-text">
          <p class="now-time">{nowLabel(view.now.time)}</p>
          <p class="now-big">{[view.now.point, view.now.speed].filter(Boolean).join(' ') || 'Not in the forecast'}</p>
          <p class="now-words">{[view.now.from, view.now.gust].filter(Boolean).join(', ')}</p>
        </div>
        {#if view.rated}<RatingMark rating={view.now.rating} label={view.now.ratingLabel} />{/if}
      </div>
      {#if view.rated && view.now.light}<p class="light">{LIGHT_WIND_NOTE}</p>{/if}
    {/if}
  {/if}

  <h4>{GOOD_WINDS_TITLE}</h4>
  {#if marking}
    <p class="explain">{WIND_NAMING_TEXT} {STAND_RULE_TEXT}</p>
    <p class="sk-muted help">{COMPASS_HELP}</p>
    <WindCompass marked={marking.sectors} onToggle={(s) => wind.toggle(s)} disabled={wind.markSaving} />
    <p class="marks" aria-live="polite">{goodWindsText(marking.sectors)}</p>
    {#if wind.markFailed}<p class="sk-problem" role="alert"><Icon name="caution" size={20} /><span>{MARKS_PROBLEM_TEXT}</span></p>{/if}
    <div class="marks-acts">
      <button class="sk-btn primary" disabled={wind.markSaving} onclick={() => void wind.saveMarks()}><Icon name="check" />{wind.markSaving ? 'Saving' : SAVE_MARKS}</button>
      <button class="sk-btn plain" disabled={wind.markSaving} onclick={() => wind.cancelMarking()}>{CANCEL_MARKS}</button>
      <button class="sk-btn plain clear" disabled={wind.markSaving || marking.sectors.length === 0} onclick={() => wind.clearMarks()}>{CLEAR_MARKS}</button>
    </div>
  {:else}
    <p class="marks">{goodWindsText(w.goodWinds)}</p>
    {#if invite}
      <p class="invite">{STAND_INVITE_TEXT}</p>
      <p class="sk-muted explain">{WIND_NAMING_TEXT} {STAND_RULE_TEXT}</p>
    {/if}
    <button class="sk-btn wide mark-btn" onclick={() => wind.startMarking(w.id)}>{w.goodWinds.length ? CHANGE_MARKS_BUTTON : MARK_BUTTON}</button>
  {/if}

  {#if view && view.rows.length}
    <h4>Hour by hour</h4>
    <div class="hours">
      <!-- Each day in its own box, so its name stays at the top only while its own hours are in view. -->
      {#each groups as g (g.rows[0]?.timeMs)}
        <div class="day-box">
        {#if g.day}<p class="day">{g.day}</p>{/if}
        <ol>
          {#each g.rows as r (r.timeMs)}
            <li class:rated={view.rated}>
              <span class="time">{r.time}</span>
              <WindArrow toDeg={rowArrowDeg(r)} size={22} />
              <span class="what">
                {r.wind}
                {#if view.rated && r.light}<small>{LIGHT_WIND_NOTE}</small>{/if}
              </span>
              {#if view.rated}<RatingMark rating={r.rating} label={r.ratingLabel} />{/if}
            </li>
          {/each}
        </ol>
        </div>
      {/each}
    </div>
    {#if view.rows.length > FIRST_HOURS}
      <button class="sk-btn plain wide more" onclick={() => (wind.allHoursFor = allHours ? null : w.id)}>{allHours ? FEWER_HOURS : moreHoursText(view.rows.length - FIRST_HOURS)}</button>
    {/if}
  {/if}

  {#if view}
    <p class="source">{view.source}</p>
    {#if !warning}
      <button class="sk-btn wide again" disabled={busy || wind.askingFor === w.id} aria-busy={busy} onclick={() => void wind.fetch(w.id)}>
        {#if busy}<Icon name="clock" />{GETTING}{:else}<Icon name="retry" />{GET_AGAIN}{/if}
      </button>
      <!-- The same words as at the top of the section, where this button is: the top is out of sight from here. Read out once, from the top. -->
      {#if failure && !busy}<p class="sk-problem" aria-hidden="true"><Icon name="caution" size={20} /><span>{failureText(failure, !!saved)}</span></p>{/if}
    {/if}
  {/if}
</section>

<style>
  .wind {
    margin-top: 4px;
  }

  h4 {
    margin: 16px 0 4px;
    font-size: 1rem;
    font-weight: 800;
  }

  .note p {
    margin-top: 2px;
    line-height: 1.4;
  }

  .intro,
  .explain,
  .invite {
    line-height: 1.4;
  }

  .get {
    margin-top: 10px;
  }

  .warn {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin-top: 4px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fff4d6;
    border: 1px solid #c99a2e;
    color: #3d2a00;
    font-weight: 600;
    line-height: 1.35;
  }

  .now {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: var(--radius);
    background: var(--surface-alt);
  }

  .now-text {
    flex: 1;
    min-width: 0;
  }

  .now-time {
    color: var(--text-muted);
    font-size: 0.9rem;
    font-weight: 700;
  }

  .now-big {
    font-size: 1.45rem;
    font-weight: 800;
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
  }

  .now-words {
    line-height: 1.3;
  }

  .light {
    margin-top: 6px;
    color: var(--text-muted);
    font-size: 0.92rem;
  }

  .marks {
    font-weight: 700;
    margin-top: 2px;
  }

  .invite {
    margin-top: 6px;
  }

  .explain {
    margin-top: 4px;
  }

  .help {
    margin-top: 4px;
  }

  .mark-btn {
    margin-top: 10px;
  }

  .marks-acts {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 6px;
    margin-top: 10px;
  }

  .marks-acts .sk-btn {
    padding: 0 6px;
    font-size: 0.98rem;
  }

  .day {
    position: sticky;
    top: -14px;
    z-index: 1;
    margin: 10px 0 0;
    padding: 6px 0 4px;
    background: var(--surface);
    border-bottom: 2px solid var(--line-strong);
    font-weight: 800;
  }

  .hours ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .hours li {
    display: grid;
    grid-template-columns: 3.6em 22px 1fr;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 4px 0;
    border-bottom: 1px solid var(--line);
  }

  .hours li.rated {
    grid-template-columns: 3.6em 22px 1fr auto;
  }

  .time {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .what {
    line-height: 1.25;
    min-width: 0;
  }

  .what small {
    display: block;
    color: var(--text-muted);
    font-size: 0.85rem;
  }

  .more {
    margin-top: 10px;
  }

  .source {
    margin-top: 12px;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .again {
    margin-top: 8px;
  }
</style>
