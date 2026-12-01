// Plain TypeScript: no React, three.js, Fiber, or drei import, so it runs under Vitest in Node (FV10).
import type { EditCommand } from "../../model/commands.ts";
import type { Scenario } from "../../model/scenario-schema.ts";
import { snap } from "../helpers/snap.ts";
import { heightHit, heightPlaneNormal } from "../helpers/height-plane.ts";
import { snapHeight } from "../helpers/height-snap.ts";
import type { CarriedPoses, ZonePreview } from "../helpers/zone-preview.ts";
import { zoneElevationCommand, zoneElevationPreview } from "../helpers/zone-elevation.ts";
import type { ZoneFootprint } from "../helpers/settings-schema.ts";
import { type Corner, cornerPoint, movedRect, type Pt, type Rect, resizedRect } from "../helpers/zone-rect.ts";
import { zoneMoveCommand, zoneMovePreview } from "../helpers/zone-move.ts";
import { zoneResizeCommand } from "../helpers/zone-resize.ts";
import { DRAG_THRESHOLD_PX, exceedsDragThreshold, rayPlaneHit, type Point2, type Vec3 } from "./drag.ts";

/** A pointer ray in world space. */
export type Ray = { origin: Vec3; direction: Vec3 };

/**
 * A Zone Gesture in progress (R-VIEW-27 to 29). `dragging` turns true once the pointer has moved more than the
 * drag threshold from `press`. `last` is the value the last preview showed: the command uses it (FV3), so the
 * preview and the command cannot differ. A resize keeps `minSize` (the Snap_Step) from its last step.
 */
export type ZoneGesture =
  | {
      kind: "move";
      id: string;
      press: Point2;
      dragging: boolean;
      startRect: Rect;
      startHit: Pt;
      elevation: number;
      last: Pt;
    }
  | {
      kind: "resize";
      id: string;
      press: Point2;
      dragging: boolean;
      corner: Corner;
      startRect: Rect;
      elevation: number;
      last: Pt;
      minSize: number;
    }
  | {
      kind: "height";
      id: string;
      press: Point2;
      dragging: boolean;
      center: Pt;
      normal: Pt;
      startElevation: number;
      startHitY: number;
      last: number;
    };

/** What one pointer move shows: the previewed Zone and the poses of its Carried_Nodes; `null` when nothing would change. */
export type GesturePreview = { zone: ZonePreview; nodes: CarriedPoses } | null;

/** The center of a Rect. */
function centerOf(r: Rect): Pt {
  return { x: r.x, z: r.z };
}

/**
 * Starts a move when the press ray hits the Zone plane at the Zone's elevation. Returns `null` when the ray
 * misses that plane.
 */
export function beginMove(id: string, rect: Rect, elevation: number, press: Point2, ray: Ray): ZoneGesture | null {
  const hit = rayPlaneHit(ray.origin, ray.direction, elevation);
  if (hit === null) return null;
  return {
    kind: "move",
    id,
    press,
    dragging: false,
    startRect: rect,
    startHit: { x: hit.x, z: hit.z },
    elevation,
    last: centerOf(rect),
  };
}

/**
 * Starts a resize from one corner of the Zone (R-VIEW-28.1). The fixed corner is the opposite one, so the
 * corner is the only input the press needs.
 */
export function beginResize(
  id: string,
  rect: Rect,
  elevation: number,
  corner: Corner,
  press: Point2,
): ZoneGesture {
  return {
    kind: "resize",
    id,
    press,
    dragging: false,
    corner,
    startRect: rect,
    elevation,
    last: cornerPoint(rect, corner),
    minSize: 0,
  };
}

/**
 * Starts a height change. The vertical plane through the floor center is fixed here, facing the camera
 * (FV5). Returns `null` when the press ray does not meet that plane.
 */
export function beginHeight(
  id: string,
  rect: Rect,
  elevation: number,
  press: Point2,
  ray: Ray,
  camera: Vec3,
): ZoneGesture | null {
  const center = centerOf(rect);
  const normal = heightPlaneNormal(center, camera);
  const startHitY = heightHit(ray.origin, ray.direction, center, normal);
  if (startHitY === null) return null;
  return {
    kind: "height",
    id,
    press,
    dragging: false,
    center,
    normal,
    startElevation: elevation,
    startHitY,
    last: elevation,
  };
}

/**
 * One pointer move. Returns `null` while the pointer is within the drag threshold of `press` (R-VIEW-13.1).
 * Otherwise returns the next Gesture and the preview to show. This is the only place that snaps (FV3): the move
 * center goes through `movedRect`, the resize corner through `snap`, and the height through `snapHeight`. A ray
 * that misses the plane keeps the last value (R-VIEW-27.4, 28.6, 29.4).
 */
export function stepGesture(
  g: ZoneGesture,
  now: Point2,
  ray: Ray,
  scenario: Scenario,
  footprints: readonly ZoneFootprint[],
  snapStep: number,
): { gesture: ZoneGesture; preview: GesturePreview } | null {
  if (!g.dragging && !exceedsDragThreshold(g.press, now, DRAG_THRESHOLD_PX)) return null;
  const dragging = true;
  if (g.kind === "move") {
    const hit = rayPlaneHit(ray.origin, ray.direction, g.elevation);
    const last = hit === null ? g.last : centerOf(movedRect(g.startRect, g.startHit, { x: hit.x, z: hit.z }, snapStep));
    const gesture: ZoneGesture = { ...g, dragging, last };
    return { gesture, preview: zoneMovePreview(scenario, footprints, g.id, last) };
  }
  if (g.kind === "resize") {
    const hit = rayPlaneHit(ray.origin, ray.direction, g.elevation);
    const last = hit === null ? g.last : snapCorner(hit, snapStep);
    const next = resizedRect(g.startRect, g.corner, last, snapStep);
    const gesture: ZoneGesture = { ...g, dragging, last, minSize: snapStep };
    // A resize moves no Node, so the preview holds the Zone only.
    return { gesture, preview: { zone: { id: g.id, rect: next, elevation: g.elevation }, nodes: new Map() } };
  }
  const hitY = heightHit(ray.origin, ray.direction, g.center, g.normal);
  const last = hitY === null ? g.last : snapHeight(g.startElevation + (hitY - g.startHitY), snapStep);
  const gesture: ZoneGesture = { ...g, dragging, last };
  return { gesture, preview: zoneElevationPreview(scenario, footprints, g.id, last) };
}

/** The ray hit on the Zone plane, snapped to the Snap_Step (FV3). */
function snapCorner(hit: Vec3, step: number): Pt {
  const p = snap({ x: hit.x, y: 0, z: hit.z }, step);
  return { x: p.x, z: p.z };
}

/**
 * The Edit_Command of a released Gesture, built from `last` (FV3). Returns `null` when the Gesture never
 * dragged, or when nothing would change. The command helpers do no snapping.
 */
export function finishGesture(
  g: ZoneGesture,
  scenario: Scenario,
  footprints: readonly ZoneFootprint[],
): EditCommand | null {
  if (!g.dragging) return null;
  if (g.kind === "move") return zoneMoveCommand(scenario, footprints, g.id, g.last);
  if (g.kind === "resize") return zoneResizeCommand(scenario, footprints, g.id, g.corner, g.last, g.minSize);
  return zoneElevationCommand(scenario, g.id, g.last);
}
