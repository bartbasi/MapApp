// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Replays a walk to the Android emulator, one GPS fix a second, for the
// track recorder's check (the brief: "A two-hour replayed route with the
// screen off produces one continuous track with no gaps").
//
// The walk goes round and round a rectangle of country roads at a steady
// walking pace. Every fix sent is written to a file, one JSON object a
// line ({ "timeMs", "lat", "lng" }), so the recorded track can be compared
// with what was sent (src/tracks/recorded-track.check.test.ts).
//
// It talks to an emulator only. The serial must be given and must be an
// emulator's ("emulator-5554"): it refuses anything else, so it can never
// send positions to a real phone that is plugged in.
//
// Usage:
//   node scripts/replay-route.mjs --serial emulator-5554 --seconds 7200 --out ../build/route-sent.jsonl
//   Optional: --speed 1.4 (meters a second), --start 0 (seconds into the walk, to go on after a stop)

import { spawnSync } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback;
}

const serial = arg('serial', '');
const seconds = Number(arg('seconds', '7200'));
const speed = Number(arg('speed', '1.4'));
const startAt = Number(arg('start', '0'));
const out = resolve(arg('out', 'route-sent.jsonl'));
const adb = process.env['ADB'] ?? (process.env['ANDROID_HOME'] ? `${process.env['ANDROID_HOME']}/platform-tools/adb` : 'adb');

if (!/^emulator-\d+$/.test(serial)) {
  console.error('Give the emulator\'s serial: --serial emulator-5554. This script never talks to a real phone.');
  process.exit(1);
}
if (!(seconds > 0) || !(speed > 0 && speed < 50) || !(startAt >= 0)) {
  console.error('--seconds and --speed must be positive numbers, --start zero or more.');
  process.exit(1);
}

// A rectangle of section-line roads in Macon County, about 1.6 km by 0.8 km.
const CORNERS = [
  [-88.9300, 39.9000],
  [-88.9300, 39.9072],
  [-88.9113, 39.9072],
  [-88.9113, 39.9000],
];

const M_PER_DEG_LAT = 111_320;
const mPerDegLng = (lat) => 111_320 * Math.cos((lat * Math.PI) / 180);

/** The sides of the loop, with their lengths in meters. */
const SIDES = CORNERS.map((a, i) => {
  const b = CORNERS[(i + 1) % CORNERS.length];
  const dx = (b[0] - a[0]) * mPerDegLng((a[1] + b[1]) / 2);
  const dy = (b[1] - a[1]) * M_PER_DEG_LAT;
  return { a, b, length: Math.hypot(dx, dy) };
});
const LOOP_M = SIDES.reduce((sum, s) => sum + s.length, 0);

/** Where the walker is after `meters` along the loop. */
export function positionAt(meters) {
  let left = ((meters % LOOP_M) + LOOP_M) % LOOP_M;
  for (const s of SIDES) {
    if (left <= s.length) {
      const t = left / s.length;
      return { lng: s.a[0] + (s.b[0] - s.a[0]) * t, lat: s.a[1] + (s.b[1] - s.a[1]) * t };
    }
    left -= s.length;
  }
  return { lng: CORNERS[0][0], lat: CORNERS[0][1] };
}

function send(p) {
  // The emulator console takes longitude first.
  const r = spawnSync(adb, ['-s', serial, 'emu', 'geo', 'fix', p.lng.toFixed(7), p.lat.toFixed(7)], { encoding: 'utf8', timeout: 5000 });
  return r.status === 0 && !/KO|error/i.test(`${r.stdout}${r.stderr}`);
}

if (startAt === 0) writeFileSync(out, '');
console.log(`Loop of ${Math.round(LOOP_M)} m. Sending ${seconds} fixes to ${serial} at ${speed} m/s, from second ${startAt}. Fixes are written to ${out}.`);

const began = Date.now();
let failed = 0;
for (let i = 0; i < seconds; i++) {
  const due = began + i * 1000;
  const wait = due - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const p = positionAt((startAt + i) * speed);
  const ok = send(p);
  if (!ok) failed++;
  appendFileSync(out, `${JSON.stringify({ timeMs: Date.now(), lat: Number(p.lat.toFixed(7)), lng: Number(p.lng.toFixed(7)), sent: ok })}\n`);
  if (failed > 30 && failed > i / 2) {
    console.error('Most fixes are being refused. Is the emulator running?');
    process.exit(1);
  }
  if ((i + 1) % 300 === 0) console.log(`${i + 1} s: ${((startAt + i + 1) * speed / 1000).toFixed(2)} km walked, ${failed} fixes refused`);
}
console.log(`Done: ${seconds} fixes over ${((Date.now() - began) / 1000).toFixed(0)} s, ${failed} refused.`);
