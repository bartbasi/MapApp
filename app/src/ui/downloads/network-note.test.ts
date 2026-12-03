// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { OFFLINE_CONFIRM_MS, networkNoteKind } from './network-note';

describe('networkNoteKind', () => {
  it('says nothing on Wi-Fi and gives the mobile data note on a metered network', () => {
    expect(networkNoteKind({ online: true, metered: false }, 0)).toBe('none');
    expect(networkNoteKind({ online: true, metered: true }, 0)).toBe('metered');
  });

  it('says it is checking while an offline answer is new, and offline once it has held', () => {
    const off = { online: false, metered: false };
    expect(networkNoteKind(off, 0)).toBe('checking');
    expect(networkNoteKind(off, OFFLINE_CONFIRM_MS - 1)).toBe('checking');
    expect(networkNoteKind(off, OFFLINE_CONFIRM_MS)).toBe('offline');
  });
});
