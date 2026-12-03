// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The position of a corner the user stands on, from the average of the last
// several good GPS fixes rather than one fix, which jumps about by a meter or
// more from one second to the next.
//
// THE RULE
//
// - A fix is used only when its accuracy is known, no rougher than
//   MAX_USED_ACCURACY_M (15 m: "too rough" on the bar), and no rougher than
//   twice the best accuracy among the fixes kept. When a much better fix
//   arrives, kept fixes rougher than twice its accuracy are dropped.
// - The last MAX_FIXES (20) used fixes are kept, none older than MAX_AGE_MS
//   (2 minutes).
// - The phone has moved when a new fix lies more than twice its own
//   accuracy, and more than MOVE_MIN_M (3 m), from the average so far, or
//   when it reports a ground speed over MOVE_SPEED_MPS (1 m/s, a slow walk).
//   A fix that lands 2 accuracies off while the phone is still happens about
//   once in a hundred. Then the fixes before it are dropped and the average
//   starts again from it, so a step off the corner never drags the point.
// - The point is the plain mean of the kept fixes' positions.
// - Its accuracy is not the single accuracy divided by the square root of
//   the count. Fixes a second apart share most of their error (the error
//   drifts over tens of seconds to minutes), so averaging takes out the
//   second-to-second jitter, not the drift. The fixes count as
//   1 + span / CORRELATION_S independent readings (30 s), no more than their
//   number: the root mean square of their accuracies is divided by the
//   square root of that. Ten fixes over 10 s gain 13 percent; over 60 s,
//   42 percent. It is never given as smaller than the spread of the fixes
//   about their mean.
// - At least MIN_FIXES (3) are needed before an average is offered; until
//   then the single fix is used.

export interface AveragedFix {
  lng: number;
  lat: number;
  accuracyM: number;
  timeMs: number;
  speedMps?: number | null;
}

export interface FixAveraging {
  fixes: AveragedFix[];
  /** The average started again because the phone moved, and has not yet enough fixes to be offered. */
  restarted: boolean;
}

export const EMPTY_AVERAGING: FixAveraging = { fixes: [], restarted: false };

export const MAX_USED_ACCURACY_M = 15;
export const MAX_FIXES = 20;
export const MAX_AGE_MS = 120_000;
export const MOVE_MIN_M = 3;
export const MOVE_SPEED_MPS = 1;
export const CORRELATION_S = 30;
export const MIN_FIXES = 3;

const M_PER_DEG = 111_320;

function distanceM(a: { lng: number; lat: number }, b: { lng: number; lat: number }): number {
  const k = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot((a.lng - b.lng) * k, a.lat - b.lat) * M_PER_DEG;
}

function mean(fixes: readonly AveragedFix[]): { lng: number; lat: number } {
  let lng = 0;
  let lat = 0;
  for (const f of fixes) {
    lng += f.lng;
    lat += f.lat;
  }
  return { lng: lng / fixes.length, lat: lat / fixes.length };
}

/** Takes in a new fix. */
export function addFix(state: FixAveraging, fix: AveragedFix): FixAveraging {
  if (!(fix.accuracyM > 0) || !Number.isFinite(fix.accuracyM) || fix.accuracyM > MAX_USED_ACCURACY_M) return state;
  let kept = state.fixes.filter((f) => fix.timeMs - f.timeMs <= MAX_AGE_MS && f.timeMs < fix.timeMs);
  if (kept.length > 0) {
    const moved = distanceM(mean(kept), fix) > Math.max(MOVE_MIN_M, 2 * fix.accuracyM) || (fix.speedMps ?? 0) > MOVE_SPEED_MPS;
    if (moved) return { fixes: [fix], restarted: true };
    const best = Math.min(fix.accuracyM, ...kept.map((f) => f.accuracyM));
    if (fix.accuracyM > 2 * best) return { fixes: kept, restarted: state.restarted };
    kept = kept.filter((f) => f.accuracyM <= 2 * best);
  }
  const fixes = [...kept, fix].slice(-MAX_FIXES);
  return { fixes, restarted: state.restarted && fixes.length < MIN_FIXES };
}

export interface FixAverage {
  lng: number;
  lat: number;
  accuracyM: number;
  count: number;
  /** Seconds from the first fix used to the last. */
  spanS: number;
  timeMs: number;
}

/** The averaged point, or null with fewer than MIN_FIXES fixes. */
export function averageOf(state: FixAveraging): FixAverage | null {
  const f = state.fixes;
  if (f.length < MIN_FIXES) return null;
  const m = mean(f);
  const spanS = (f[f.length - 1]!.timeMs - f[0]!.timeMs) / 1000;
  const rms = Math.sqrt(f.reduce((s, x) => s + x.accuracyM * x.accuracyM, 0) / f.length);
  const independent = Math.min(f.length, 1 + spanS / CORRELATION_S);
  const spread = Math.sqrt(f.reduce((s, x) => s + distanceM(m, x) ** 2, 0) / f.length);
  return { lng: m.lng, lat: m.lat, accuracyM: Math.max(spread, rms / Math.sqrt(independent)), count: f.length, spanS, timeMs: f[f.length - 1]!.timeMs };
}
