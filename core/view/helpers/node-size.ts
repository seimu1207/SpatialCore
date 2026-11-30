/** Edge length of the box drawn for a solid Node at `scale` (1, 1, 1). */
export const SOLID_BASE_SIZE = 1;

/** Half sizes of a panel Node at `scale` (1, 1, 1). Equal to `HALF_WIDTH` and `HALF_HEIGHT` in `scene/edge-line.tsx`. */
const PANEL_HALF_WIDTH = 0.8;
const PANEL_HALF_HEIGHT = 0.6;

type Vec3 = { x: number; y: number; z: number };

/** Drawing style of a Node: `panel` (flat text or image) or `solid` (opaque box). */
export type NodeShape = "panel" | "solid";

/** Half width and half height of a Node's front rectangle, in world units, for the given drawing style and scale. */
export function halfSize(shape: NodeShape, scale: Vec3): { hx: number; hy: number } {
  if (shape === "solid") {
    return { hx: (SOLID_BASE_SIZE / 2) * scale.x, hy: (SOLID_BASE_SIZE / 2) * scale.y };
  }
  return { hx: PANEL_HALF_WIDTH * scale.x, hy: PANEL_HALF_HEIGHT * scale.y };
}
