import { describe, expect, it } from "vitest";
import { checkCameraMove } from "./camera-move.ts";

const valid = {
  position: { x: 0, y: 2, z: -5 },
  target: { x: 0, y: 0, z: 0 },
};

describe("checkCameraMove (R-VIEW-33.5)", () => {
  it("accepts a pose with finite components and returns a copy", () => {
    const r = checkCameraMove(valid);
    expect(r).toEqual({ ok: true, pose: valid });
    if (r.ok) {
      expect(r.pose.position).not.toBe(valid.position);
      expect(r.pose.target).not.toBe(valid.target);
    }
  });

  it("refuses a non-object", () => {
    const r = checkCameraMove(null);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toEqual([{ path: "pose", message: "must be an object with position and target" }]);
  });

  it("refuses a NaN, an Infinity, and a missing component", () => {
    for (const bad of [
      { ...valid, position: { x: Number.NaN, y: 2, z: -5 } },
      { ...valid, target: { x: 0, y: Number.POSITIVE_INFINITY, z: 0 } },
      { ...valid, position: { x: 0, y: 2 } },
      { position: valid.position },
    ]) {
      const r = checkCameraMove(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors[0].path).toBe("pose");
    }
  });

  it("refuses a position equal to the target", () => {
    const r = checkCameraMove({ position: { x: 1, y: 1, z: 1 }, target: { x: 1, y: 1, z: 1 } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0].message).toBe("position must differ from target");
  });

  it("accepts a position that differs from the target in one component only", () => {
    expect(checkCameraMove({ position: { x: 0, y: 0, z: 1 }, target: { x: 0, y: 0, z: 0 } }).ok).toBe(true);
  });
});
