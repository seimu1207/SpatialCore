/** Height snap helper (FV6, R-VIEW-29.2). Plain data only; imports only `snap.ts`. */

import { snap } from "./snap.ts";

/**
 * Round an elevation to the nearest multiple of `step`. This is the `x` of `snap` applied to
 * `{ x: value, y: 0, z: 0 }`, so a halfway value rounds toward positive infinity and `-0` becomes `0`.
 * Applying it to its own result returns the same value. Never throws.
 */
export function snapHeight(value: number, step: number): number {
  return snap({ x: value, y: 0, z: 0 }, step).x;
}
