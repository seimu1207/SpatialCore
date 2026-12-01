import type { ZoneFootprint } from "./settings-schema.ts";
import { snap } from "./snap.ts";

/** A point on the horizontal plane. */
export type Pt = { x: number; z: number };

/** The footprint of a Zone as a centered rectangle on the horizontal plane (`x`, `z` is the center). */
export type Rect = { x: number; z: number; width: number; depth: number };

/**
 * A corner of a Rect (FV4). `n` is the side with the smaller `z`, `s` the larger `z`;
 * `w` the side with the smaller `x`, `e` the larger `x`.
 */
export type Corner = "nw" | "ne" | "sw" | "se";

/** The Rect of a `rect` footprint, or `null` for any other kind (a `ring` is never selectable or edited). */
export function rectOf(fp: ZoneFootprint): Rect | null {
  return fp.kind === "rect" ? { x: fp.x, z: fp.z, width: fp.width, depth: fp.depth } : null;
}

/** The position of one corner of `r`. */
export function cornerPoint(r: Rect, c: Corner): Pt {
  const dx = c.endsWith("e") ? 1 : -1;
  const dz = c.startsWith("s") ? 1 : -1;
  return { x: r.x + (dx * r.width) / 2, z: r.z + (dz * r.depth) / 2 };
}

/** The corner diagonally across from `c`. */
export function oppositeCorner(c: Corner): Corner {
  const ns = c.startsWith("n") ? "s" : "n";
  const ew = c.endsWith("w") ? "e" : "w";
  return `${ns}${ew}` as Corner;
}

/**
 * The Rect after a move (R-VIEW-27.1, 27.2). The new center is the snapped sum of the start center and the
 * pointer offset `hit - pressHit`; the size does not change.
 */
export function movedRect(start: Rect, pressHit: Pt, hit: Pt, step: number): Rect {
  const center = snap({ x: start.x + (hit.x - pressHit.x), y: 0, z: start.z + (hit.z - pressHit.z) }, step);
  return { x: center.x, z: center.z, width: start.width, depth: start.depth };
}

/**
 * The Rect after a resize (R-VIEW-28.1). `point` is the confirmed (already snapped) corner: this function does no
 * snapping. The corner opposite to `corner` stays where `start` puts it. Only the minimum size applies, so the
 * rectangle never flips: a pointer that crosses the fixed corner gives `minSize` on the original side.
 */
export function resizedRect(start: Rect, corner: Corner, point: Pt, minSize: number): Rect {
  const fixed = cornerPoint(start, oppositeCorner(corner));
  // The side of the dragged corner comes from its name, not from comparing coordinates: a width below the
  // precision of the coordinates would otherwise compare equal and flip the rectangle.
  const sx = corner.endsWith("e") ? 1 : -1;
  const sz = corner.startsWith("s") ? 1 : -1;
  const width = Math.max(minSize, sx * (point.x - fixed.x));
  const depth = Math.max(minSize, sz * (point.z - fixed.z));
  return { x: fixed.x + (sx * width) / 2, z: fixed.z + (sz * depth) / 2, width, depth };
}
