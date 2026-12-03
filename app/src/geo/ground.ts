// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Lengths and areas measured on the ground, on the WGS84 ellipsoid. Used for
// property line lengths and for the measuring tool, where a few tenths of a
// foot matter. Never measured in raw degrees or in web mercator meters: at
// 40 degrees north a web mercator meter is only 0.77 ground meters.
//
// - A length is measured with the ellipsoid's two radii of curvature taken
//   at the middle latitude of each straight piece. Against Vincenty's
//   geodesic formula it agrees to 0.1 mm up to 2 km and to 0.1 m at 47 km
//   (ground.test.ts).
// - An area is the shoelace sum in the ellipsoidal sinusoidal projection,
//   which is equal-area, so no scale correction is needed.

/** A point as [longitude, latitude] in degrees. */
export type LngLatPair = readonly [number, number];

const A = 6378137; // WGS84 semi-major axis, meters
const F = 1 / 298.257223563; // WGS84 flattening
const E2 = F * (2 - F);
const DEG = Math.PI / 180;

/** The prime vertical (east-west) and meridional (north-south) radii of curvature at a latitude, in meters. */
function radii(latDeg: number): { n: number; m: number } {
  const s = Math.sin(latDeg * DEG);
  const w = 1 - E2 * s * s;
  return { n: A / Math.sqrt(w), m: (A * (1 - E2)) / (w * Math.sqrt(w)) };
}

/** The ground distance in meters between two points. */
export function groundDistanceM(a: LngLatPair, b: LngLatPair): number {
  const midLat = (a[1] + b[1]) / 2;
  const { n, m } = radii(midLat);
  const dx = (b[0] - a[0]) * DEG * n * Math.cos(midLat * DEG);
  const dy = (b[1] - a[1]) * DEG * m;
  return Math.hypot(dx, dy);
}

/** The length of a path through the points, in meters. */
export function pathLengthM(points: readonly LngLatPair[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += groundDistanceM(points[i - 1]!, points[i]!);
  return total;
}

/** Meridian arc length in meters from lat0 to lat, by Simpson's rule (exact to well under a millimeter over a few kilometers). */
function meridianArc(lat0: number, lat: number): number {
  const mid = (lat0 + lat) / 2;
  return ((lat - lat0) * DEG * (radii(lat0).m + 4 * radii(mid).m + radii(lat).m)) / 6;
}

/**
 * The signed area of a ring in square meters: positive when it runs
 * counterclockwise (with north up). The ring may or may not repeat its first
 * point at the end.
 */
export function ringSignedAreaM2(ring: readonly LngLatPair[]): number {
  const n = ring.length;
  if (n < 3) return 0;
  let lng0 = 0;
  let lat0 = 0;
  for (const p of ring) {
    lng0 += p[0];
    lat0 += p[1];
  }
  lng0 /= n;
  lat0 /= n;
  // Ellipsoidal sinusoidal projection about the ring's middle: equal-area.
  const xy = ring.map(([lng, lat]) => [(lng - lng0) * DEG * radii(lat).n * Math.cos(lat * DEG), meridianArc(lat0, lat)] as const);
  let s = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) s += xy[j]![0] * xy[i]![1] - xy[i]![0] * xy[j]![1];
  return s / 2;
}

/** The area of a ring in square meters, whichever way it runs. */
export function ringAreaM2(ring: readonly LngLatPair[]): number {
  return Math.abs(ringSignedAreaM2(ring));
}

/**
 * The area of a polygon given as GeoJSON rings: the first ring is the
 * outline, any others are holes.
 */
export function polygonAreaM2(rings: readonly (readonly LngLatPair[])[]): number {
  let total = 0;
  rings.forEach((r, i) => (total += i === 0 ? ringAreaM2(r) : -ringAreaM2(r)));
  return Math.max(0, total);
}
