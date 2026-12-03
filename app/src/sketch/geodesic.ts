// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Short geodesics on the WGS84 ellipsoid, for placing a sketch on the
// ground: from a point, a direction and a distance to the far point (the
// direct problem), and back (the inverse problem).
//
// THE METHOD
//
// The direct problem is solved by the mid-latitude rule in short steps. On
// one step the geodesic is taken as straight in the plane that touches the
// ellipsoid at the step's middle, scaled by the two radii of curvature
// there, and its direction at the middle is the starting direction turned
// by half the meridian convergence (the change in longitude times the sine
// of the latitude). The middle is found by iterating. The error of one step
// grows with the cube of its length, so the line is walked in steps of at
// most STEP_M and the error stays far under a millimeter.
//
// Measured against Vincenty's formulas (test-geodesic.ts, a separate
// implementation used only by the tests), at 40 degrees north in every
// direction: 0.0001 mm at 1 km, 0.0005 mm at 5 km and 0.002 mm at 20 km
// (geodesic.test.ts holds it to 0.001 mm out to 5 km). That is far below
// anything a phone or a deed can see.
//
// The inverse problem is the direct one turned round: a first guess from
// the mid-latitude rule, then a few corrections that make the direct
// problem land on the target. So the two always agree with each other.

/** A point as [longitude, latitude] in degrees. */
export type LngLat = readonly [number, number];

const A = 6378137; // WGS84 semi-major axis, meters
const F = 1 / 298.257223563; // WGS84 flattening
const E2 = F * (2 - F);
const DEG = Math.PI / 180;

/** The longest step of the direct problem, in meters. */
export const STEP_M = 250;

/** The prime vertical (east-west) and meridional (north-south) radii of curvature at a latitude in radians, in meters. */
function radii(phi: number): { n: number; m: number } {
  const s = Math.sin(phi);
  const w = 1 - E2 * s * s;
  return { n: A / Math.sqrt(w), m: (A * (1 - E2)) / (w * Math.sqrt(w)) };
}

/** One short step: from (phi, lam) in radians with azimuth az (radians), s meters. */
function step(phi: number, lam: number, az: number, s: number): [number, number, number] {
  let phiM = phi;
  let azM = az;
  let dPhi = 0;
  let dLam = 0;
  for (let i = 0; i < 5; i++) {
    const { n, m } = radii(phiM);
    dPhi = (s * Math.cos(azM)) / m;
    dLam = (s * Math.sin(azM)) / (n * Math.cos(phiM));
    phiM = phi + dPhi / 2;
    azM = az + (dLam / 2) * Math.sin(phiM);
  }
  return [phi + dPhi, lam + dLam, az + dLam * Math.sin(phiM)];
}

export interface DirectResult {
  /** The far point. */
  at: [number, number];
  /** The direction of the geodesic at the far point, degrees clockwise from north. */
  azimuthDeg: number;
}

/** The point a distance (meters) from a start along a starting direction (degrees clockwise from north). */
export function geodesicDirect(from: LngLat, azimuthDeg: number, distanceM: number): DirectResult {
  let phi = from[1] * DEG;
  let lam = from[0] * DEG;
  let az = azimuthDeg * DEG;
  if (distanceM < 0) {
    az += Math.PI;
    distanceM = -distanceM;
  }
  const steps = Math.max(1, Math.ceil(distanceM / STEP_M));
  const s = distanceM / steps;
  for (let i = 0; i < steps; i++) [phi, lam, az] = step(phi, lam, az, s);
  const azDeg = (((az / DEG) % 360) + 360) % 360;
  return { at: [lam / DEG, phi / DEG], azimuthDeg: azDeg };
}

export interface InverseResult {
  distanceM: number;
  /** The direction at the start, degrees clockwise from north, 0 up to 360. */
  azimuthDeg: number;
}

/** A first guess at the inverse problem by the mid-latitude rule. */
function inverseGuess(a: LngLat, b: LngLat): InverseResult {
  const phiM = ((a[1] + b[1]) / 2) * DEG;
  const { n, m } = radii(phiM);
  const dLam = (b[0] - a[0]) * DEG;
  const north = (b[1] - a[1]) * DEG * m;
  const east = dLam * n * Math.cos(phiM);
  const distanceM = Math.hypot(east, north);
  const azM = Math.atan2(east, north);
  const az = azM - (dLam / 2) * Math.sin(phiM);
  return { distanceM, azimuthDeg: (((az / DEG) % 360) + 360) % 360 };
}

/** The distance in meters and the starting direction from one point to another. */
export function geodesicInverse(a: LngLat, b: LngLat): InverseResult {
  if (a[0] === b[0] && a[1] === b[1]) return { distanceM: 0, azimuthDeg: 0 };
  let { distanceM, azimuthDeg } = inverseGuess(a, b);
  // Correct the guess until the direct problem lands on b: the miss, seen
  // from b in a flat frame, is turned into a change of distance and direction.
  for (let i = 0; i < 4; i++) {
    const got = geodesicDirect(a, azimuthDeg, distanceM).at;
    const phi = b[1] * DEG;
    const { n, m } = radii(phi);
    const missE = (b[0] - got[0]) * DEG * n * Math.cos(phi);
    const missN = (b[1] - got[1]) * DEG * m;
    if (Math.hypot(missE, missN) < 1e-9) break;
    // The miss is measured along the far end's direction.
    const end = geodesicDirect(a, azimuthDeg, distanceM).azimuthDeg * DEG;
    const along = missE * Math.sin(end) + missN * Math.cos(end);
    const across = missE * Math.cos(end) - missN * Math.sin(end);
    distanceM += along;
    if (distanceM > 0) azimuthDeg += (across / distanceM) / DEG;
    azimuthDeg = ((azimuthDeg % 360) + 360) % 360;
  }
  return { distanceM, azimuthDeg };
}
