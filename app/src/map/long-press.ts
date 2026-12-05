// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Telling a long press on the map from a tap or a drag: one finger (or the
// mouse button) put down and held for LONG_PRESS_MS without moving more than
// LONG_PRESS_SLOP_PX. A second finger, a move, a drag or a zoom cancels it.
// The click a browser may send when the button is let go after a long press
// is not a tap, so it is swallowed.

export const LONG_PRESS_MS = 600;
export const LONG_PRESS_SLOP_PX = 10;
/** A click this soon after a long press was let go belongs to it. */
export const SWALLOW_CLICK_MS = 700;

export interface Timers {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

const windowTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export class LongPress {
  private timer: unknown = null;
  private start: { x: number; y: number } | null = null;
  /** The last press became a long press; set until the click after it, or the next press. */
  private fired = false;
  private releasedAt: number | null = null;

  constructor(
    private readonly fire: (x: number, y: number) => void,
    private readonly timers: Timers = windowTimers,
  ) {}

  /** A finger or the button went down. `fingers` is how many are on the screen now. */
  down(x: number, y: number, fingers: number): void {
    this.stop();
    this.fired = false;
    this.releasedAt = null;
    if (fingers !== 1) return;
    this.start = { x, y };
    this.timer = this.timers.set(() => {
      this.timer = null;
      this.start = null;
      this.fired = true;
      this.fire(x, y);
    }, LONG_PRESS_MS);
  }

  move(x: number, y: number): void {
    if (this.start && Math.hypot(x - this.start.x, y - this.start.y) > LONG_PRESS_SLOP_PX) this.stop();
  }

  up(now: number): void {
    this.stop();
    if (this.fired) this.releasedAt = now;
  }

  /** The map moved, or the gesture was taken over: no long press. */
  cancel(): void {
    this.stop();
  }

  /** True for the click that comes from letting go after a long press: the caller ignores it. */
  swallowClick(now: number): boolean {
    if (!this.fired) return false;
    const mine = this.releasedAt === null || now - this.releasedAt <= SWALLOW_CLICK_MS;
    this.fired = false;
    this.releasedAt = null;
    return mine;
  }

  private stop(): void {
    if (this.timer !== null) this.timers.clear(this.timer);
    this.timer = null;
    this.start = null;
  }
}
