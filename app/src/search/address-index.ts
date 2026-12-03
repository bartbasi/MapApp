// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The address search's data in memory: every range and street of the
// installed `addresses` archives, each feature id once per layer (README
// "The address search rule", step 1), held in typed arrays rather than one
// object per feature. Only the fields the search uses are kept: the side of
// the line and the street's range count are not.
//
// Coordinates are kept as whole millionths of a degree. The pipeline writes
// them to 6 decimals, so this loses nothing (checked on every value of both
// counties' archives in real-addresses.test.ts); a value with more decimals
// would move by at most half a millionth of a degree, about 5 cm.

import { looseKey } from './address-key';

/** Where a feature came from: one installed archive of the `addresses` layer. */
export interface AddressSourceInfo {
  /** The archive's label, for example "il-macon/addresses" (archive-meta.ts archiveLabel). */
  archiveId: string;
  /** The county id, for example "il-macon". */
  county: string;
  /** The county's name as its metadata gives it, for example "Macon County, Illinois". */
  countyName: string;
  /** The downloaded area, when the archive did not come with the app. */
  area?: string;
}

/** One `ranges` feature's properties, as a tile holds them. */
export interface RangeProps {
  name: string;
  key: string;
  hf: number;
  ht: number;
  par: 'O' | 'E' | 'B';
  zip: string;
  pre?: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  xm?: number;
  ym?: number;
}

/** One `streets` feature's properties, as a tile holds them. */
export interface StreetProps {
  name: string;
  key: string;
  zip: string;
  x: number;
  y: number;
  w: number;
  s: number;
  e: number;
  n: number;
  lo?: number;
  hi?: number;
}

/** A range as the search reads it back. */
export interface RangeRecord extends RangeProps {
  id: number;
  source: number;
}

/** A street as the search reads it back. */
export interface StreetRecord extends StreetProps {
  id: number;
  source: number;
}

const PARITY = ['O', 'E', 'B'] as const;
const NONE = -0x80000000; // Int32 marker for an absent value
const MICRO = 1e6;

const micro = (v: number): number => Math.round(v * MICRO);
const deg = (v: number): number => v / MICRO;

function isInt32(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v > NONE && v <= 0x7fffffff;
}
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 180;
const isStr = (v: unknown): v is string => typeof v === 'string';

/** Interns strings into a list, so each distinct name, key or ZIP code is held once. */
class StringTable {
  readonly list: string[] = [];
  private readonly index = new Map<string, number>();
  id(s: string): number {
    let i = this.index.get(s);
    if (i === undefined) {
      i = this.list.length;
      this.list.push(s);
      this.index.set(s, i);
    }
    return i;
  }
}

/** The ranges and streets that share one key. */
interface KeyEntry {
  ranges: Int32Array;
  streets: Int32Array;
}

/** Collects features while tiles are read, then becomes an AddressIndex. */
export class AddressIndexBuilder {
  private readonly sources: AddressSourceInfo[] = [];
  private readonly strings = new StringTable();
  private readonly rangeIds = new Set<number>();
  private readonly streetIds = new Set<number>();
  // Ranges: id, then per range [key, name, zip, pre, par, hf, ht, source] and 6 coordinates.
  private readonly rId: number[] = [];
  private readonly rInt: number[] = [];
  private readonly rCoord: number[] = [];
  // Streets: id, then per street [key, name, zip, lo, hi, source] and 6 coordinates.
  private readonly sId: number[] = [];
  private readonly sInt: number[] = [];
  private readonly sCoord: number[] = [];
  /** Features left out because a field was missing or out of range. */
  skipped = 0;
  /** Features left out because a feature with the same id was already read. */
  duplicates = 0;

  /** Registers an archive; its number is what addRange and addStreet take as `source`. */
  addSource(info: AddressSourceInfo): number {
    this.sources.push(info);
    return this.sources.length - 1;
  }

  /** Adds one `ranges` feature, unless its id was seen. Properties are checked, not trusted. */
  addRange(id: number | undefined, p: Record<string, unknown>, source: number): void {
    if (typeof id !== 'number' || !Number.isSafeInteger(id)) {
      this.skipped++;
      return;
    }
    if (this.rangeIds.has(id)) {
      this.duplicates++;
      return;
    }
    const par = PARITY.indexOf(p.par as 'O');
    const bent = p.xm !== undefined || p.ym !== undefined;
    if (
      !isStr(p.name) || !isStr(p.key) || !isStr(p.zip) || (p.pre !== undefined && !isStr(p.pre)) || par < 0 ||
      !isInt32(p.hf) || !isInt32(p.ht) || !isNum(p.x0) || !isNum(p.y0) || !isNum(p.x1) || !isNum(p.y1) ||
      (bent && (!isNum(p.xm) || !isNum(p.ym)))
    ) {
      this.skipped++;
      return;
    }
    this.rangeIds.add(id);
    const s = this.strings;
    this.rId.push(id);
    this.rInt.push(s.id(p.key), s.id(p.name), s.id(p.zip), s.id(p.pre ?? ''), par, p.hf, p.ht, source);
    this.rCoord.push(micro(p.x0), micro(p.y0), micro(p.x1), micro(p.y1), bent ? micro(p.xm as number) : NONE, bent ? micro(p.ym as number) : NONE);
  }

  /** Adds one `streets` feature, unless its id was seen. */
  addStreet(id: number | undefined, p: Record<string, unknown>, source: number): void {
    if (typeof id !== 'number' || !Number.isSafeInteger(id)) {
      this.skipped++;
      return;
    }
    if (this.streetIds.has(id)) {
      this.duplicates++;
      return;
    }
    const hasSpan = p.lo !== undefined || p.hi !== undefined;
    if (
      !isStr(p.name) || !isStr(p.key) || !isStr(p.zip) || !isNum(p.x) || !isNum(p.y) ||
      !isNum(p.w) || !isNum(p.s) || !isNum(p.e) || !isNum(p.n) || (hasSpan && (!isInt32(p.lo) || !isInt32(p.hi)))
    ) {
      this.skipped++;
      return;
    }
    this.streetIds.add(id);
    const s = this.strings;
    this.sId.push(id);
    this.sInt.push(s.id(p.key), s.id(p.name), s.id(p.zip), hasSpan ? (p.lo as number) : NONE, hasSpan ? (p.hi as number) : NONE, source);
    this.sCoord.push(micro(p.x), micro(p.y), micro(p.w), micro(p.s), micro(p.e), micro(p.n));
  }

  build(): AddressIndex {
    return new AddressIndex(
      this.sources,
      this.strings.list,
      Float64Array.from(this.rId),
      Int32Array.from(this.rInt),
      Int32Array.from(this.rCoord),
      Float64Array.from(this.sId),
      Int32Array.from(this.sInt),
      Int32Array.from(this.sCoord),
      { skipped: this.skipped, duplicates: this.duplicates },
    );
  }
}

const R_INT = 8;
const S_INT = 6;
const COORDS = 6;

/** The installed address data, ready to search. Built by AddressIndexBuilder; never changed after. */
export class AddressIndex {
  /** Every distinct key, sorted. */
  readonly keys: readonly string[];
  private readonly byKey = new Map<string, KeyEntry>();
  private readonly byLoose = new Map<string, string[]>();

  /** @internal Use AddressIndexBuilder. */
  constructor(
    readonly sources: readonly AddressSourceInfo[],
    private readonly strings: readonly string[],
    private readonly rId: Float64Array,
    private readonly rInt: Int32Array,
    private readonly rCoord: Int32Array,
    private readonly sId: Float64Array,
    private readonly sInt: Int32Array,
    private readonly sCoord: Int32Array,
    readonly counts: { skipped: number; duplicates: number },
  ) {
    const ranges = new Map<number, number[]>();
    const streets = new Map<number, number[]>();
    for (let i = 0; i < rId.length; i++) push(ranges, rInt[i * R_INT]!, i);
    for (let i = 0; i < sId.length; i++) push(streets, sInt[i * S_INT]!, i);
    const keyIds = new Map<string, number>();
    for (const k of new Set([...ranges.keys(), ...streets.keys()])) keyIds.set(strings[k]!, k);
    this.keys = [...keyIds.keys()].sort(compareText);
    for (const key of this.keys) {
      const k = keyIds.get(key)!;
      this.byKey.set(key, { ranges: Int32Array.from(ranges.get(k) ?? []), streets: Int32Array.from(streets.get(k) ?? []) });
      const loose = looseKey(key);
      const list = this.byLoose.get(loose);
      if (list) list.push(key);
      else this.byLoose.set(loose, [key]);
    }
  }

  get rangeCount(): number {
    return this.rId.length;
  }

  get streetCount(): number {
    return this.sId.length;
  }

  /** True when no address data was read. */
  get empty(): boolean {
    return this.rId.length === 0 && this.sId.length === 0;
  }

  /** Bytes held in the typed arrays (the strings and maps are on top of this). */
  get arrayBytes(): number {
    return [this.rId, this.rInt, this.rCoord, this.sId, this.sInt, this.sCoord].reduce((n, a) => n + a.byteLength, 0);
  }

  hasKey(key: string): boolean {
    return this.byKey.has(key);
  }

  /** The keys whose loose key is this, sorted; empty if none. */
  keysWithLoose(loose: string): readonly string[] {
    return this.byLoose.get(loose) ?? [];
  }

  /** The indices of the ranges with this key. */
  rangesOf(key: string): Int32Array {
    return this.byKey.get(key)?.ranges ?? EMPTY;
  }

  /** The indices of the streets with this key. */
  streetsOf(key: string): Int32Array {
    return this.byKey.get(key)?.streets ?? EMPTY;
  }

  range(i: number): RangeRecord {
    const a = this.rInt;
    const c = this.rCoord;
    const o = i * R_INT;
    const q = i * COORDS;
    const pre = this.strings[a[o + 3]!]!;
    const r: RangeRecord = {
      id: this.rId[i]!,
      key: this.strings[a[o]!]!,
      name: this.strings[a[o + 1]!]!,
      zip: this.strings[a[o + 2]!]!,
      par: PARITY[a[o + 4]!]!,
      hf: a[o + 5]!,
      ht: a[o + 6]!,
      source: a[o + 7]!,
      x0: deg(c[q]!),
      y0: deg(c[q + 1]!),
      x1: deg(c[q + 2]!),
      y1: deg(c[q + 3]!),
    };
    if (pre !== '') r.pre = pre;
    if (c[q + 4] !== NONE) {
      r.xm = deg(c[q + 4]!);
      r.ym = deg(c[q + 5]!);
    }
    return r;
  }

  street(i: number): StreetRecord {
    const a = this.sInt;
    const c = this.sCoord;
    const o = i * S_INT;
    const q = i * COORDS;
    const r: StreetRecord = {
      id: this.sId[i]!,
      key: this.strings[a[o]!]!,
      name: this.strings[a[o + 1]!]!,
      zip: this.strings[a[o + 2]!]!,
      source: a[o + 5]!,
      x: deg(c[q]!),
      y: deg(c[q + 1]!),
      w: deg(c[q + 2]!),
      s: deg(c[q + 3]!),
      e: deg(c[q + 4]!),
      n: deg(c[q + 5]!),
    };
    if (a[o + 3] !== NONE) {
      r.lo = a[o + 3]!;
      r.hi = a[o + 4]!;
    }
    return r;
  }

  /** The ZIP code of street i, without building its record. */
  streetZip(i: number): string {
    return this.strings[this.sInt[i * S_INT + 2]!]!;
  }

  /** The longitude of street i's middle, without building its record. */
  streetLng(i: number): number {
    return deg(this.sCoord[i * COORDS]!);
  }

  /** The latitude of street i's middle, without building its record. */
  streetLat(i: number): number {
    return deg(this.sCoord[i * COORDS + 1]!);
  }
}

const EMPTY = new Int32Array(0);

function push(m: Map<number, number[]>, k: number, v: number): void {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
}

/** Python's string order (by code point), which the reference sorts with. */
export function compareText(a: string, b: string): number {
  if (a === b) return 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; ) {
    const ca = a.codePointAt(i)!;
    const cb = b.codePointAt(i)!;
    if (ca !== cb) return ca - cb;
    i += ca > 0xffff ? 2 : 1;
  }
  return a.length - b.length;
}
