// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Test support, not used by the app: Vincenty's direct and inverse formulas
// on the WGS84 ellipsoid (T. Vincenty, "Direct and inverse solutions of
// geodesics on the ellipsoid with application of nested equations", Survey
// Review, 1975), written here from the published equations. They are a
// different method from geodesic.ts, so the tests compare two independent
// answers. Vincenty's formulas are good to about 0.1 mm on any line.

const A = 6378137;
const F = 1 / 298.257223563;
const B = A * (1 - F);
const DEG = Math.PI / 180;

function seriesAB(cos2Alpha: number): { bigA: number; bigB: number } {
  const u2 = (cos2Alpha * (A * A - B * B)) / (B * B);
  const bigA = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2)));
  const bigB = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
  return { bigA, bigB };
}

function deltaSigma(bigB: number, sinS: number, cosS: number, cos2Sm: number): number {
  return (
    bigB *
    sinS *
    (cos2Sm + (bigB / 4) * (cosS * (-1 + 2 * cos2Sm * cos2Sm) - (bigB / 6) * cos2Sm * (-3 + 4 * sinS * sinS) * (-3 + 4 * cos2Sm * cos2Sm)))
  );
}

/** Vincenty direct: the far point [lng, lat] from a start, an azimuth in degrees and a distance in meters. */
export function vincentyDirect(from: readonly [number, number], azDeg: number, s: number): [number, number] {
  const phi1 = from[1] * DEG;
  const a1 = azDeg * DEG;
  const sinA1 = Math.sin(a1);
  const cosA1 = Math.cos(a1);
  const tanU1 = (1 - F) * Math.tan(phi1);
  const cosU1 = 1 / Math.sqrt(1 + tanU1 * tanU1);
  const sinU1 = tanU1 * cosU1;
  const sigma1 = Math.atan2(tanU1, cosA1);
  const sinAlpha = cosU1 * sinA1;
  const cos2Alpha = 1 - sinAlpha * sinAlpha;
  const { bigA, bigB } = seriesAB(cos2Alpha);
  let sigma = s / (B * bigA);
  let cos2Sm = 0;
  let sinS = 0;
  let cosS = 0;
  for (let i = 0; i < 200; i++) {
    cos2Sm = Math.cos(2 * sigma1 + sigma);
    sinS = Math.sin(sigma);
    cosS = Math.cos(sigma);
    const next = s / (B * bigA) + deltaSigma(bigB, sinS, cosS, cos2Sm);
    if (Math.abs(next - sigma) < 1e-14) {
      sigma = next;
      break;
    }
    sigma = next;
  }
  cos2Sm = Math.cos(2 * sigma1 + sigma);
  sinS = Math.sin(sigma);
  cosS = Math.cos(sigma);
  const x = sinU1 * sinS - cosU1 * cosS * cosA1;
  const phi2 = Math.atan2(sinU1 * cosS + cosU1 * sinS * cosA1, (1 - F) * Math.sqrt(sinAlpha * sinAlpha + x * x));
  const lam = Math.atan2(sinS * sinA1, cosU1 * cosS - sinU1 * sinS * cosA1);
  const C = (F / 16) * cos2Alpha * (4 + F * (4 - 3 * cos2Alpha));
  const L = lam - (1 - C) * F * sinAlpha * (sigma + C * sinS * (cos2Sm + C * cosS * (-1 + 2 * cos2Sm * cos2Sm)));
  return [from[0] + L / DEG, phi2 / DEG];
}

/** Vincenty inverse: the distance in meters and the starting azimuth in degrees between two points. */
export function vincentyInverse(p1: readonly [number, number], p2: readonly [number, number]): { distanceM: number; azimuthDeg: number } {
  const L = (p2[0] - p1[0]) * DEG;
  const tanU1 = (1 - F) * Math.tan(p1[1] * DEG);
  const cosU1 = 1 / Math.sqrt(1 + tanU1 * tanU1);
  const sinU1 = tanU1 * cosU1;
  const tanU2 = (1 - F) * Math.tan(p2[1] * DEG);
  const cosU2 = 1 / Math.sqrt(1 + tanU2 * tanU2);
  const sinU2 = tanU2 * cosU2;
  let lam = L;
  let sinS = 0;
  let cosS = 0;
  let sigma = 0;
  let cos2Alpha = 0;
  let cos2Sm = 0;
  let sinLam = 0;
  let cosLam = 0;
  for (let i = 0; i < 200; i++) {
    sinLam = Math.sin(lam);
    cosLam = Math.cos(lam);
    sinS = Math.sqrt((cosU2 * sinLam) ** 2 + (cosU1 * sinU2 - sinU1 * cosU2 * cosLam) ** 2);
    if (sinS === 0) return { distanceM: 0, azimuthDeg: 0 };
    cosS = sinU1 * sinU2 + cosU1 * cosU2 * cosLam;
    sigma = Math.atan2(sinS, cosS);
    const sinAlpha = (cosU1 * cosU2 * sinLam) / sinS;
    cos2Alpha = 1 - sinAlpha * sinAlpha;
    cos2Sm = cos2Alpha === 0 ? 0 : cosS - (2 * sinU1 * sinU2) / cos2Alpha;
    const C = (F / 16) * cos2Alpha * (4 + F * (4 - 3 * cos2Alpha));
    const next = L + (1 - C) * F * sinAlpha * (sigma + C * sinS * (cos2Sm + C * cosS * (-1 + 2 * cos2Sm * cos2Sm)));
    if (Math.abs(next - lam) < 1e-14) {
      lam = next;
      break;
    }
    lam = next;
  }
  const { bigA, bigB } = seriesAB(cos2Alpha);
  const s = B * bigA * (sigma - deltaSigma(bigB, sinS, cosS, cos2Sm));
  const az = Math.atan2(cosU2 * sinLam, cosU1 * sinU2 - sinU1 * cosU2 * cosLam);
  return { distanceM: s, azimuthDeg: ((az / DEG) % 360 + 360) % 360 };
}
