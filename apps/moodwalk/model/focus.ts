/**
 * The focus pose of a Zone (R-APP2-25.3; design amendment 2026-12-01, deviations D-A1, D-A2, D-A4). Plain TypeScript:
 * no DOM, no `Date`, no randomness, so it runs under Vitest in Node.
 */
import type { CameraPose, ZoneFootprint } from "../../../core/view/helpers/settings-schema.ts";
import type { Node } from "../../../core/model/scenario-schema.ts";
import { LAYOUT } from "./layout.ts";
import { isSolidType } from "./solids.ts";

/** Pitch of the camera above the floor: 45 degrees (R-APP2-25.3.3). */
export const FOCUS_PITCH = Math.PI / 4;
/** Half-angle of the cone that must contain the Zone: 15 degrees, inside the 20 degrees of R-APP2-25.3.4. */
export const FOCUS_CONE = (15 * Math.PI) / 180;
/** Largest distance from the camera to a corner (R-APP2-25.3.5, D-A2). The far plane of the Core_View is 500. */
export const FAR_LIMIT = 400;
/** Largest larger side of the footprint, in units (R-APP2-25.3.7). */
export const MAX_SIDE = 100;
/** Minimum distance from the target to the camera beyond the sphere (R-APP2-25.3.5). */
export const NEAR_MARGIN = 2;
/** View_Aspect below which the Zone may be cut off at its sides (R-APP2-25.3.6). */
export const MIN_ASPECT = 0.8;

/** Half sizes of a panel per unit of `scale` (node-panel.tsx: BASE_WIDTH 1.6, BASE_HEIGHT 1.2, BASE_THICKNESS 0.02). */
const PANEL_HALF = { x: 0.8, y: 0.6, z: 0.01 };
/** Half size of a solid per unit of `scale` (solid-shape.tsx: SOLID_BASE_SIZE 1). */
const SOLID_HALF = 0.5;

/** The part of a Node that the focus reads. */
export type FocusNode = Pick<Node, "type" | "position" | "scale">;

/** Radius of a sphere that contains the drawn box of a Node, whatever its rotation (D-A1). */
export function nodeRadius(node: Pick<Node, "type" | "scale">): number {
  if (isSolidType(node.type)) {
    return SOLID_HALF * Math.hypot(node.scale.x, node.scale.y, node.scale.z);
  }
  return Math.hypot(PANEL_HALF.x * node.scale.x, PANEL_HALF.y * node.scale.y, PANEL_HALF.z * node.scale.z);
}

/**
 * The top height of a Zone's Nodes (D-A1): the larger of `elevation + panelY` and, for each Node, its `position.y`
 * plus the radius of its bounding sphere. With no Nodes it is `elevation + panelY`.
 */
export function zoneTop(nodes: readonly FocusNode[], elevation: number): number {
  let top = elevation + LAYOUT.panelY;
  for (const node of nodes) {
    top = Math.max(top, node.position.y + nodeRadius(node));
  }
  return top;
}

export type FocusRefusal = "too-large" | "no-fit" | "no-footprint";

export type FocusResult =
  | { ok: true; pose: CameraPose; fits: boolean }
  | { ok: false; reason: FocusRefusal };

/**
 * The Zone_Focus_Pose (R-APP2-25.3). The target is the centre of the footprint at the floor. The camera stands at
 * distance `D` on a 45 degree line in front of the Zone, where `D = max(S / sin 15°, S + 2)` and `S` is the radius of the
 * sphere about the target that contains every corner (at heights `elevation` and `top`). Then every corner lies within
 * 15 degrees of the view direction, the camera is above and in front of the Zone, and the corners lie between 2 units
 * and `D + S` units away. A refusal names the first rule the Zone breaks.
 */
export function zoneFocus(
  footprint: ZoneFootprint | undefined,
  elevation: number,
  top: number,
  aspect: number,
): FocusResult {
  if (footprint === undefined || footprint.kind !== "rect") return { ok: false, reason: "no-footprint" };
  const hx = footprint.width / 2;
  const hz = footprint.depth / 2;
  if (2 * Math.max(hx, hz) > MAX_SIDE) return { ok: false, reason: "too-large" };
  const cx = footprint.x;
  const cz = footprint.z;
  const h = top - elevation;
  const s = Math.sqrt(hx * hx + hz * hz + h * h);
  const d = Math.max(s / Math.sin(FOCUS_CONE), s + NEAR_MARGIN);
  const position = {
    x: cx,
    y: elevation + d * Math.sin(FOCUS_PITCH),
    z: cz - d * Math.cos(FOCUS_PITCH),
  };
  let far = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const y of [elevation, top]) {
        far = Math.max(far, Math.hypot(cx + sx * hx - position.x, y - position.y, cz + sz * hz - position.z));
      }
    }
  }
  if (far > FAR_LIMIT) return { ok: false, reason: "no-fit" };
  return {
    ok: true,
    pose: { position, target: { x: cx, y: elevation, z: cz } },
    fits: aspect >= MIN_ASPECT,
  };
}
