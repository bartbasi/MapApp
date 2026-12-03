// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Which note the Offline maps screen shows about the connection.
//
// The phone counts as online only once Android has validated the network
// (NetworkWatch.java). Just after the app is installed or the phone wakes,
// that check can take a few seconds, and until it is done the answer is
// "offline" although the network is up (finding F7). So an offline answer
// is not said as "You are offline" until it has held for OFFLINE_CONFIRM_MS;
// before that the screen says, neutrally, that it is checking. Downloads
// themselves follow the true state at once; only the words wait.

import type { NetworkState } from '../../downloads/contract';

export const OFFLINE_CONFIRM_MS = 4000;

export type NetworkNoteKind = 'none' | 'checking' | 'offline' | 'metered';

/** The note for a network state that has been offline for `offlineForMs` (0 when online). */
export function networkNoteKind(net: NetworkState, offlineForMs: number): NetworkNoteKind {
  if (!net.online) return offlineForMs >= OFFLINE_CONFIRM_MS ? 'offline' : 'checking';
  return net.metered ? 'metered' : 'none';
}

export const CHECKING_TEXT = 'Checking the connection.';
