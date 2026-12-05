// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

import { describe, expect, it } from 'vitest';
import { MAX_NAME, MAX_NOTES, newWaypoint, validateWaypoint } from '../../waypoints/waypoint';
import { applyForm, draftForSave, fieldNote, formFits, formFrom, pickColor, pickType } from './waypoint-form';

const at = { lng: -88.95, lat: 39.84, accuracyM: 4, elevationM: null, source: 'gps' as const, time: '2026-12-05T12:00:00.000Z' };
const fresh = () => newWaypoint('w1', at, 'corner', new Date('2026-12-05T12:00:00Z'));

describe('the waypoint form', () => {
  it('starts from the waypoint, with its color not picked by hand when it is its type’s', () => {
    const f = formFrom(fresh());
    expect(f).toEqual({ name: '', type: 'corner', customType: '', notes: '', color: 'pink', colorByHand: false });
    expect(formFrom({ ...fresh(), color: 'blue' }).colorByHand).toBe(true);
  });

  it('gives a new type its color until a color is picked by hand', () => {
    let f = pickType(formFrom(fresh()), 'parking');
    expect(f.color).toBe('blue');
    f = pickColor(f, 'red');
    f = pickType(f, 'tree-stand');
    expect(f.color).toBe('red');
  });

  it('keeps a color picked by hand whatever the order of the taps', () => {
    const start = formFrom(fresh());
    // Color first, then a type.
    expect(pickType(pickColor(start, 'blue'), 'custom').color).toBe('blue');
    // "Other" first, then a color, then the word typed (the keyboard), then another type tried and "Other" again.
    let f = pickColor(pickType(start, 'custom'), 'blue');
    f = { ...f, customType: 'Other1' };
    f = pickType(pickType(f, 'parking'), 'custom');
    expect(f.color).toBe('blue');
    // The same type tapped again.
    expect(pickType(pickColor(start, 'blue'), 'corner').color).toBe('blue');
    // A color that happens to be the type's own, picked by hand, still stays when the type changes.
    expect(pickType(pickColor(pickType(start, 'parking'), 'blue'), 'tree-stand').color).toBe('blue');
    // And it is what is saved.
    expect(applyForm(fresh(), f, new Date()).color).toBe('blue');
  });

  it('keeps the word for Other while another type is tried, and saves it only with Other', () => {
    let f = { ...pickType(formFrom(fresh()), 'custom'), customType: 'Well head' };
    f = pickType(f, 'parking');
    expect(f.customType).toBe('Well head');
    expect(applyForm(fresh(), f, new Date()).customType).toBe('');
    expect(applyForm(fresh(), pickType(f, 'custom'), new Date()).customType).toBe('Well head');
  });

  it('keeps good winds marked in the panel while the form was open', () => {
    const draft = fresh();
    const stored = { ...fresh(), goodWinds: [14, 15, 0, 1], updatedAt: '2026-12-05T13:00:00.000Z' };
    const w = applyForm(draftForSave(draft, stored), { ...formFrom(draft), name: 'North stand' }, new Date('2026-12-05T14:00:00Z'));
    expect(w.goodWinds).toEqual([14, 15, 0, 1]);
    expect(w.name).toBe('North stand');
    // A new waypoint has nothing stored yet.
    expect(draftForSave(draft, null)).toBe(draft);
  });

  it('saves text tidied, with a new change time, and the result reads back as a waypoint', () => {
    const f = { ...formFrom(fresh()), name: '  NE  corner\tpin ', notes: 'Iron pipe.\r\n  Found 2026.  ' };
    const w = applyForm(fresh(), f, new Date('2026-12-06T09:00:00Z'));
    expect(w.name).toBe('NE corner pin');
    expect(w.notes).toBe('Iron pipe.\n  Found 2026.');
    expect(w.updatedAt).toBe('2026-12-06T09:00:00.000Z');
    expect(w.createdAt).toBe('2026-12-05T12:00:00.000Z');
    expect(validateWaypoint(w)).toEqual([]);
  });

  it('says nothing well under a limit, counts near it, and refuses to save over it', () => {
    expect(fieldNote('name', 'a'.repeat(10))).toBeNull();
    expect(fieldNote('name', 'a'.repeat(MAX_NAME))).toEqual({ text: `${MAX_NAME} of ${MAX_NAME} characters.`, over: false });
    expect(fieldNote('name', 'a'.repeat(MAX_NAME + 3))).toEqual({ text: '3 characters too long. Shorten it to save.', over: true });
    // Spaces that would be tidied away do not count.
    expect(fieldNote('name', `${'a'.repeat(MAX_NAME)}     `)?.over).toBe(false);
    const f = formFrom(fresh());
    expect(formFits({ ...f, notes: 'x'.repeat(MAX_NOTES + 1) })).toBe(false);
    expect(formFits({ ...f, customType: 'x'.repeat(100) })).toBe(true);
    expect(formFits({ ...f, type: 'custom', customType: 'x'.repeat(100) })).toBe(false);
  });
});
