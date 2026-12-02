// Plain TypeScript: no React, three.js, or DOM, so it runs under Vitest in Node.
import type { ValidationError } from "../../model/scenario-schema.ts";
import type { CameraPose } from "./settings-schema.ts";

export type CameraMoveCheck = { ok: true; pose: CameraPose } | { ok: false; errors: ValidationError[] };

type Point = { x: number; y: number; z: number };

function fail(message: string): CameraMoveCheck {
  return { ok: false, errors: [{ path: "pose", message }] };
}

/** A point with the finite numeric components `x`, `y`, `z`, or `null` (R-VIEW-33.5). */
function readPoint(value: unknown): Point | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  const { x, y, z } = v;
  if (typeof x !== "number" || typeof y !== "number" || typeof z !== "number") return null;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  return { x, y, z };
}

/**
 * Checks a Camera_Move pose given by the App (R-VIEW-33.2, 33.5). The pose is valid when `position` and `target` each
 * have finite `x`, `y`, `z`, and `position` differs from `target`. A valid pose is returned as a copy, so a later change
 * of the App's object does not change the View_State.
 */
export function checkCameraMove(pose: unknown): CameraMoveCheck {
  if (typeof pose !== "object" || pose === null) return fail("must be an object with position and target");
  const { position, target } = pose as Record<string, unknown>;
  const p = readPoint(position);
  if (p === null) return fail("position must have finite x, y, and z");
  const t = readPoint(target);
  if (t === null) return fail("target must have finite x, y, and z");
  if (p.x === t.x && p.y === t.y && p.z === t.z) return fail("position must differ from target");
  return { ok: true, pose: { position: { ...p }, target: { ...t } } };
}
