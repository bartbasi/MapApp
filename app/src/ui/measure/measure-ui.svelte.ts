// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// What the measuring tool's bar, its cross on the map and the map screen
// share while the tool is open. It lives as long as the app, so a fold or
// unfold, or a panel opened over the tool, keeps the measurement.

import type { LngLatPair } from '../../geo/ground';
import { EMPTY_PATH, type MeasurePath, type SnapKind } from '../../measure/measure-path';

export class MeasureUi {
  /** The tool is open: map taps aim the cross instead of opening panels. */
  open = $state(false);
  path = $state.raw<MeasurePath>(EMPTY_PATH);
  /** The user has finished: the result stays on the map, no more points are placed. */
  finished = $state(false);
  /** Points snap to property corners and lines. */
  snapOn = $state(true);
  /** Where the next point would go: the map's middle, under the cross. */
  aim = $state.raw<LngLatPair | null>(null);
  /** Where the next point would snap to, worked out when the map stops moving. */
  target = $state.raw<{ at: LngLatPair; kind: SnapKind } | null>(null);

  start(): void {
    this.open = true;
    this.finished = false;
  }

  /** Leaves the tool and forgets the measurement. */
  leave(): void {
    this.open = false;
    this.finished = false;
    this.path = EMPTY_PATH;
    this.target = null;
  }

  /** Starts a new measurement in the open tool. */
  clear(): void {
    this.path = EMPTY_PATH;
    this.finished = false;
  }
}
