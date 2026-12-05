// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Which waypoint a tap on the map was meant for, from the pins and names the
// map found round the finger, and a record of the last few taps for a tester
// to read from the debug port.
//
// A pin is small, so the reach is generous: the pin's own radius and a
// fingertip more. A name lies under its pin, so a tap on it counts as a tap
// a little way from the pin. The nearest wins.

/** A pin or a name the map found round the tap. */
export interface PinCandidate {
  /** The waypoint's id; absent for a pin being placed, which cannot be tapped. */
  id: string | null;
  /** The map layer it was found in. */
  layer: string;
  preview: boolean;
  /** The pin's middle on the screen. */
  x: number;
  y: number;
}

export interface PinChoice {
  id: string | null;
  /** Each candidate with its distance from the tap, as weighed. */
  weighed: { id: string | null; layer: string; preview: boolean; d: number }[];
}

/** How far below its pin a name may be tapped and still count as a tap at the pin. */
export const LABEL_ALLOWANCE_PX = 40;

export function pickWaypoint(found: readonly PinCandidate[], x: number, y: number, reach: number, labelLayer: string): PinChoice {
  let id: string | null = null;
  let best = Infinity;
  const weighed: PinChoice['weighed'] = [];
  for (const f of found) {
    const raw = Math.hypot(x - f.x, y - f.y);
    const d = f.layer === labelLayer ? Math.max(0, raw - LABEL_ALLOWANCE_PX) : raw;
    weighed.push({ id: f.id, layer: f.layer, preview: f.preview, d: Math.round(d * 10) / 10 });
    if (f.id === null || f.preview || d > reach || d >= best) continue;
    id = f.id;
    best = d;
  }
  return { id, weighed };
}

/** What happened to one tap, for a tester (App.svelte exposes the last few in a test build). */
export interface TapRecord {
  /** When, by the page's clock. */
  timeMs: number;
  /** Where the finger met the map, in screen pixels from the map's top left. */
  x: number;
  y: number;
  zoom: number;
  /** The waypoint chosen, and every pin and name the map found within reach. */
  waypoint: PinChoice;
  sketch: string | null;
  track: string | null;
  site: boolean;
  /** What the map screen did with the tap, set by App.svelte. */
  outcome: string;
}

/** Keeps the last few taps, newest last. */
export class TapLog {
  private readonly items: TapRecord[] = [];
  constructor(private readonly size = 8) {}

  add(r: TapRecord): TapRecord {
    this.items.push(r);
    while (this.items.length > this.size) this.items.shift();
    return r;
  }

  list(): TapRecord[] {
    return this.items.map((r) => ({ ...r, waypoint: { ...r.waypoint, weighed: [...r.waypoint.weighed] } }));
  }
}
