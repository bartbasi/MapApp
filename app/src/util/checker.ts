// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The strict reader's helper for the user's stored documents (saved sketches,
// waypoints): each check that fails adds one reason, with the path of the
// field, so a document that cannot be read says exactly why.

export type Obj = Record<string, unknown>;

export class Checker {
  readonly errors: string[] = [];

  fail(path: string, why: string): void {
    this.errors.push(`${path}: ${why}`);
  }

  obj(v: unknown, path: string, keys: readonly string[]): v is Obj {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) {
      this.fail(path, 'not an object');
      return false;
    }
    for (const k of Object.keys(v)) if (!keys.includes(k)) this.fail(`${path}.${k}`, 'unknown field');
    for (const k of keys) if (!(k in v)) this.fail(`${path}.${k}`, 'missing');
    return true;
  }

  num(v: unknown, path: string, ok: (n: number) => boolean, range: string): boolean {
    if (typeof v !== 'number' || !Number.isFinite(v) || !ok(v)) {
      this.fail(path, `not a number ${range}`);
      return false;
    }
    return true;
  }

  str(v: unknown, path: string): v is string {
    if (typeof v !== 'string') {
      this.fail(path, 'not text');
      return false;
    }
    return true;
  }

  oneOf<T extends string>(v: unknown, path: string, options: readonly T[]): v is T {
    if (typeof v !== 'string' || !options.includes(v as T)) {
      this.fail(path, `not one of ${options.join(', ')}`);
      return false;
    }
    return true;
  }

  time(v: unknown, path: string): void {
    if (!this.str(v, path)) return;
    if (!/^\d{4}-\d{2}-\d{2}T/.test(v) || Number.isNaN(Date.parse(v))) this.fail(path, 'not an ISO 8601 time');
  }

  arr(v: unknown, path: string): v is unknown[] {
    if (!Array.isArray(v)) {
      this.fail(path, 'not a list');
      return false;
    }
    return true;
  }
}
