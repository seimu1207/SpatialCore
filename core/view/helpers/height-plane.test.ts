import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { boundedArb } from "./arbitraries.ts";
import { heightHit, heightPlaneNormal } from "./height-plane.ts";

const vec = fc.record({ x: boundedArb, y: boundedArb, z: boundedArb });
// A ray that is not nearly horizontal, so the height computed from t stays well conditioned.
const dirArb = fc.record({
  x: boundedArb,
  y: fc.oneof(fc.double({ min: 0.1, max: 10, noNaN: true }), fc.double({ min: -10, max: -0.1, noNaN: true })),
  z: boundedArb,
});
const pt = fc.record({ x: boundedArb, z: boundedArb });

describe("heightPlaneNormal", () => {
  it("is a horizontal unit vector toward the camera", () => {
    fc.assert(
      fc.property(pt, vec, (center, camera) => {
        const n = heightPlaneNormal(center, camera);
        const dx = camera.x - center.x;
        const dz = camera.z - center.z;
        if (Math.hypot(dx, dz) < 1e-6) return;
        expect(Math.hypot(n.x, n.z)).toBeCloseTo(1, 9);
        expect(n.x * dz - n.z * dx).toBeCloseTo(0, 6);
        expect(n.x * dx + n.z * dz).toBeGreaterThan(0);
      }),
      { numRuns: 100 },
    );
  });

  it("is (0, 1) in z when the camera is straight above the floor center", () => {
    expect(heightPlaneNormal({ x: 2, z: 3 }, { x: 2, y: 9, z: 3 })).toStrictEqual({ x: 0, z: 1 });
  });
});

describe("heightHit", () => {
  it("returns a height whose point on the ray lies on the plane, in front of the origin", () => {
    fc.assert(
      fc.property(pt, vec, dirArb, (center, origin, direction) => {
        const normal = heightPlaneNormal(center, origin);
        const y = heightHit(origin, direction, center, normal);
        if (y === null || direction.y === 0) return;
        const t = (y - origin.y) / direction.y;
        const x = origin.x + t * direction.x;
        const z = origin.z + t * direction.z;
        const residual = normal.x * (x - center.x) + normal.z * (z - center.z);
        const scale = 1 + Math.abs(x) + Math.abs(z) + Math.abs(center.x) + Math.abs(center.z);
        expect(Math.abs(residual)).toBeLessThanOrEqual(1e-6 * scale);
        expect(t).toBeGreaterThanOrEqual(-1e-9);
      }),
      { numRuns: 100 },
    );
  });

  it("gives the exact height of a ray that crosses the plane in front of the camera", () => {
    // The plane x = 0 (center (0, 0), normal (1, 0)). The ray from (-4, 1, 0) toward (+1, 0.5, 0) meets it at t = 4.
    expect(heightHit({ x: -4, y: 1, z: 0 }, { x: 1, y: 0.5, z: 0 }, { x: 0, z: 0 }, { x: 1, z: 0 })).toBeCloseTo(3, 12);
  });

  it("returns null when the ray is parallel to the plane or the hit is behind the camera", () => {
    // Parallel: the ray runs along z, the plane is x = 0.
    expect(heightHit({ x: -4, y: 1, z: 0 }, { x: 0, y: 1, z: 1 }, { x: 0, z: 0 }, { x: 1, z: 0 })).toBeNull();
    // Behind: the plane is in the direction opposite to the ray.
    expect(heightHit({ x: 4, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, z: 0 }, { x: 1, z: 0 })).toBeNull();
  });
});
