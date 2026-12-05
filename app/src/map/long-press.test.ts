// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { LONG_PRESS_MS, LONG_PRESS_SLOP_PX, LongPress, SWALLOW_CLICK_MS, type Timers } from './long-press';

/** Timers run by hand: `tick(ms)` runs every timer due by then. */
function fakeTimers() {
  let now = 0;
  let next = 1;
  const due = new Map<number, { at: number; fn: () => void }>();
  const timers: Timers = {
    set: (fn, ms) => {
      const id = next++;
      due.set(id, { at: now + ms, fn });
      return id;
    },
    clear: (h) => void due.delete(h as number),
  };
  const tick = (ms: number) => {
    now += ms;
    for (const [id, t] of [...due]) {
      if (t.at <= now) {
        due.delete(id);
        t.fn();
      }
    }
  };
  return { timers, tick };
}

function setup() {
  const t = fakeTimers();
  const fired: [number, number][] = [];
  const lp = new LongPress((x, y) => fired.push([x, y]), t.timers);
  return { lp, fired, tick: t.tick };
}

describe('long press on the map', () => {
  it('fires once when one finger is held still long enough, at the spot it went down', () => {
    const { lp, fired, tick } = setup();
    lp.down(100, 200, 1);
    tick(LONG_PRESS_MS - 1);
    expect(fired).toEqual([]);
    tick(1);
    expect(fired).toEqual([[100, 200]]);
    tick(5000);
    expect(fired).toHaveLength(1);
  });

  it('does not fire for a tap: the finger lifted before the time', () => {
    const { lp, fired, tick } = setup();
    lp.down(10, 10, 1);
    tick(200);
    lp.up(200);
    tick(LONG_PRESS_MS);
    expect(fired).toEqual([]);
    expect(lp.swallowClick(210)).toBe(false);
  });

  it('allows a small wobble but not a drag', () => {
    const { lp, fired, tick } = setup();
    lp.down(10, 10, 1);
    lp.move(10 + LONG_PRESS_SLOP_PX * 0.7, 10 + LONG_PRESS_SLOP_PX * 0.7);
    tick(LONG_PRESS_MS);
    expect(fired).toHaveLength(1);

    lp.down(10, 10, 1);
    lp.move(10 + LONG_PRESS_SLOP_PX + 1, 10);
    tick(LONG_PRESS_MS);
    expect(fired).toHaveLength(1);
  });

  it('never fires with two fingers down, or once the map moves or zooms', () => {
    const { lp, fired, tick } = setup();
    lp.down(10, 10, 2);
    tick(LONG_PRESS_MS);
    lp.down(10, 10, 1);
    lp.cancel();
    tick(LONG_PRESS_MS);
    expect(fired).toEqual([]);
  });

  it('swallows the click that follows letting go after a long press, and only that one', () => {
    const { lp, tick } = setup();
    lp.down(10, 10, 1);
    tick(LONG_PRESS_MS);
    lp.up(1000);
    expect(lp.swallowClick(1010)).toBe(true);
    expect(lp.swallowClick(1020)).toBe(false);
  });

  it('does not swallow a later tap when no click came after the long press', () => {
    const { lp, tick } = setup();
    lp.down(10, 10, 1);
    tick(LONG_PRESS_MS);
    lp.up(1000);
    expect(lp.swallowClick(1000 + SWALLOW_CLICK_MS + 1)).toBe(false);
    // A new press clears what was left of the last one.
    lp.down(10, 10, 1);
    tick(LONG_PRESS_MS);
    lp.up(5000);
    lp.down(20, 20, 1);
    lp.up(5100);
    expect(lp.swallowClick(5110)).toBe(false);
  });
});
