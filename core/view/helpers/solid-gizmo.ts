import { gizmoAxes, type GizmoAxis } from "./gesture-commands.ts";
import type { NodeShape } from "./node-size.ts";

/**
 * The components a gizmo handle changes for a Node of the given drawing style (R-VIEW-30.5).
 * A panel uses `gizmoAxes` unchanged. A solid in `scale` mode has one handle per axis; every other
 * handle name is inert and gives no axes. Rotate mode is the same for both shapes. Never throws.
 */
export function gizmoAxesFor(shape: NodeShape, mode: "rotate" | "scale", handle: unknown): GizmoAxis[] {
  if (shape !== "solid" || mode !== "scale") return gizmoAxes(mode, handle);
  if (handle === "X") return ["x"];
  if (handle === "Y") return ["y"];
  if (handle === "Z") return ["z"];
  return [];
}

/** Which scale handles the gizmo shows. `z` appears only for a solid (R-VIEW-30.5). */
export function scaleHandlesFor(shape: NodeShape): { showX: true; showY: true; showZ: boolean } {
  return { showX: true, showY: true, showZ: shape === "solid" };
}
