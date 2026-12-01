/**
 * The vertical plane for the height handle (FV5, Q-V1). It is fixed at the press and passes through the
 * floor center, so its normal is horizontal. These helpers hold plain numbers only; no three.js.
 */

type Vec3 = { x: number; y: number; z: number };
type Pt = { x: number; z: number };

/** Below this length the camera is straight above the floor center, and the normal is `(0, 1)` in `z`. */
const STRAIGHT_ABOVE = 1e-6;

/** The horizontal unit normal from the floor center toward the camera at the press. */
export function heightPlaneNormal(center: Pt, camera: Vec3): { x: number; z: number } {
  const dx = camera.x - center.x;
  const dz = camera.z - center.z;
  const length = Math.hypot(dx, dz);
  if (length < STRAIGHT_ABOVE) return { x: 0, z: 1 };
  return { x: dx / length, z: dz / length };
}

/**
 * The `y` where a ray meets the height plane, or `null` when the ray is parallel to the plane
 * (`|dot(direction, normal)| < 1e-9`) or the hit lies behind the origin. The plane is
 * `normal · (p.xz − center) = 0`, and it contains every height.
 */
export function heightHit(
  origin: Vec3,
  direction: Vec3,
  center: Pt,
  normal: { x: number; z: number },
): number | null {
  const denominator = normal.x * direction.x + normal.z * direction.z;
  if (Math.abs(denominator) < 1e-9) return null;
  const t = -(normal.x * (origin.x - center.x) + normal.z * (origin.z - center.z)) / denominator;
  if (!(t >= 0)) return null;
  return origin.y + t * direction.y;
}
