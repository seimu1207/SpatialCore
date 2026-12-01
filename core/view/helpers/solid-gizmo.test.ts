import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { gizmoAxes, type GizmoAxis } from "./gesture-commands.ts";
import type { NodeShape } from "./node-size.ts";
import { gizmoAxesFor, scaleHandlesFor } from "./solid-gizmo.ts";

const HANDLES: unknown[] = ["X", "Y", "Z", "XY", "YZ", "XZ", "XYZ", "E", "XYZE", null, undefined, 1];

describe("solid-gizmo", () => {
  it("solid in scale mode maps X, Y, Z to one axis each", () => {
    expect(gizmoAxesFor("solid", "scale", "X")).toEqual(["x"]);
    expect(gizmoAxesFor("solid", "scale", "Y")).toEqual(["y"]);
    expect(gizmoAxesFor("solid", "scale", "Z")).toEqual(["z"]);
  });

  it("solid in scale mode gives no axes for plane, uniform, and other handles", () => {
    for (const handle of ["XY", "YZ", "XZ", "XYZ", "E", "XYZE", null, undefined, 1]) {
      expect(gizmoAxesFor("solid", "scale", handle)).toEqual([]);
    }
  });

  it("panel in scale mode equals the approved gizmoAxes for every handle name", () => {
    for (const handle of HANDLES) {
      expect(gizmoAxesFor("panel", "scale", handle)).toEqual(gizmoAxes("scale", handle));
    }
  });

  it("panel in scale mode has no z handle", () => {
    expect(gizmoAxesFor("panel", "scale", "Z")).toEqual([]);
    expect(gizmoAxesFor("panel", "scale", "XY")).toEqual(["x", "y"]);
  });

  it("both shapes in rotate mode equal the approved gizmoAxes for every handle name", () => {
    for (const handle of HANDLES) {
      expect(gizmoAxesFor("panel", "rotate", handle)).toEqual(gizmoAxes("rotate", handle));
      expect(gizmoAxesFor("solid", "rotate", handle)).toEqual(gizmoAxes("rotate", handle));
    }
    expect(gizmoAxesFor("solid", "rotate", "Z")).toEqual(["z"]);
  });

  it("scaleHandlesFor shows x and y always and z only for a solid", () => {
    expect(scaleHandlesFor("panel")).toEqual({ showX: true, showY: true, showZ: false });
    expect(scaleHandlesFor("solid")).toEqual({ showX: true, showY: true, showZ: true });
  });
});

/** Reference model of the solid scale handles: X, Y, Z map to one axis each; every other handle is inert. */
function soloScaleAxes(handle: unknown): GizmoAxis[] {
  if (handle === "X") return ["x"];
  if (handle === "Y") return ["y"];
  if (handle === "Z") return ["z"];
  return [];
}

// Feature: core-view, Property 19: P-VIEW-19 shape and zoneEditing fields are checked, and a shape changes nothing but the drawing (shape half)
describe("P-VIEW-19 shape", () => {
  it("P-VIEW-19 shape", () => {
    // **Validates: Requirements 25.2, 25.3, 30.3, 30.5**
    const handleArb = fc.oneof(
      fc.constantFrom<unknown>("X", "Y", "Z", "XY", "YZ", "XZ", "XYZ", "E", "XYZE", null, undefined, 1),
      fc.anything(),
    );
    const modeArb = fc.constantFrom<"rotate" | "scale">("rotate", "scale");
    const shapeArb = fc.constantFrom<NodeShape>("panel", "solid");

    // A solid in scale mode has one axis per X, Y, Z handle and none for any other handle.
    // A panel, and any shape in rotate mode, equals the approved gizmoAxes.
    fc.assert(
      fc.property(modeArb, handleArb, (mode, handle) => {
        const expected: GizmoAxis[] = mode === "rotate" ? gizmoAxes("rotate", handle) : soloScaleAxes(handle);
        expect(gizmoAxesFor("panel", mode, handle)).toEqual(gizmoAxes(mode, handle));
        expect(gizmoAxesFor("solid", mode, handle)).toEqual(expected);
      }),
      { numRuns: 200 },
    );

    // Only a solid shows the z scale handle; x and y are always shown.
    fc.assert(
      fc.property(shapeArb, (shape) => {
        expect(scaleHandlesFor(shape)).toEqual({ showX: true, showY: true, showZ: shape === "solid" });
      }),
      { numRuns: 200 },
    );
  });
});
