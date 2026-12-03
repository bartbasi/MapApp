// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// Puts a figure drawn in the plane onto the ground.
//
// ANCHOR
//
// One corner of the figure is put on a ground point: a GPS fix where the
// user stands on a corner pin, or a point tapped on the map.
//
// ORIENTATION
//
// By default the description's north is taken as true north at the anchor.
// A description may instead be referred to magnetic north of the year it
// was written, to grid north of a state plane zone, or to a north the
// surveyor assumed along some line, any of which can turn the whole figure
// by a degree or several. A second corner found on the ground fixes that:
// the figure is turned about the anchor until that corner lies in the
// direction of the second ground point. The turn is reported, and so is
// any difference in length between the description and the ground. The
// figure is never stretched to fit unless the user asks for it.
//
// FROM PLANE TO GROUND
//
// Each point is placed by its distance and direction from the anchor: the
// geodesic from the anchor in that direction (turned by the rotation) and
// that far (times the scale, 1 unless asked). The plane is thus laid on the
// ellipsoid as an azimuthal equidistant map about the anchor. Distances and
// directions from the anchor are exact. A side between two other corners
// comes out shorter on the ground than in the plane by a share of about
// r² / 6R², where r is the distance from the anchor and R the earth's
// radius. Measured against Vincenty for a square anchored at one corner:
// the side across the far corners is 0.004 mm short for a 1 km square and
// 0.51 mm short for a 5 km square (place.test.ts holds them to 0.01 mm and
// 1 mm). The geodesic itself is good to 0.001 mm (geodesic.ts). So the
// method's error is far below a millimeter for any lot.
//
// One effect is not an error of the method but of what "north" means over
// a large figure: true north at a corner 5 km east of the anchor differs
// from true north at the anchor by about 0.04 degree here (the meridians
// converge). A description's bearings use one north for the whole figure,
// as this does.

import type { LngLatPair } from '../geo/ground';
import { METERS_PER_FOOT, signedDeg } from './calls';
import { geodesicDirect, geodesicInverse } from './geodesic';
import type { XY } from './traverse';

const DEG = Math.PI / 180;

export interface Placement {
  /** The corner put on the ground, in the plane, in feet. */
  anchorXY: XY;
  /** Where it goes. */
  anchorAt: LngLatPair;
  /** Degrees added to every bearing of the description, clockwise. */
  rotationDeg: number;
  /** Ground feet per description foot: 1 unless the user chose to scale. */
  scale: number;
}

/** A point of the plane on the ground. */
export function placePoint(p: XY, pl: Placement): LngLatPair {
  const dx = p[0] - pl.anchorXY[0];
  const dy = p[1] - pl.anchorXY[1];
  const d = Math.hypot(dx, dy);
  if (d === 0) return pl.anchorAt;
  const az = Math.atan2(dx, dy) / DEG + pl.rotationDeg;
  return geodesicDirect(pl.anchorAt, az, d * pl.scale * METERS_PER_FOOT).at;
}

export function placePoints(points: readonly XY[], pl: Placement): LngLatPair[] {
  return points.map((p) => placePoint(p, pl));
}

export interface TwoPointFit {
  /** Degrees to turn the figure, clockwise, so the second corner points at the second ground point. */
  rotationDeg: number;
  /** The distance between the two corners in the description. */
  deedDistanceFt: number;
  /** The distance between the two ground points. */
  groundDistanceFt: number;
  /** Ground less description: negative when the points are closer together than the description says. */
  mismatchFt: number;
  /** The scale that would make them agree: ground over description. Applied only if the user asks. */
  scaleToFit: number;
}

/**
 * The turn that makes the line from the anchor corner to a second corner
 * point the same way as the line between the two ground points.
 */
export function fitTwoPoints(anchorXY: XY, secondXY: XY, anchorAt: LngLatPair, secondAt: LngLatPair): TwoPointFit | null {
  const dx = secondXY[0] - anchorXY[0];
  const dy = secondXY[1] - anchorXY[1];
  const deed = Math.hypot(dx, dy);
  const ground = geodesicInverse(anchorAt, secondAt);
  const groundFt = ground.distanceM / METERS_PER_FOOT;
  if (deed === 0 || groundFt === 0) return null;
  const deedAz = Math.atan2(dx, dy) / DEG;
  return {
    rotationDeg: signedDeg(ground.azimuthDeg - deedAz),
    deedDistanceFt: deed,
    groundDistanceFt: groundFt,
    mismatchFt: groundFt - deed,
    scaleToFit: groundFt / deed,
  };
}
