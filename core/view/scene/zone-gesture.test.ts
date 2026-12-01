import { describe, expect, it } from "vitest";
import type { Scenario } from "../../model/scenario-schema.ts";
import type { ZoneFootprint } from "../helpers/settings-schema.ts";
import type { Rect } from "../helpers/zone-rect.ts";
import { beginHeight, beginMove, beginResize, finishGesture, stepGesture, type Ray } from "./zone-gesture.ts";

const scenario: Scenario = {
  schemaVersion: 1,
  id: "gesture",
  title: { en: "Gesture" },
  nodes: [
    {
      id: "n1",
      type: "image",
      position: { x: 1, y: 1, z: 1 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      front: { image: "fictional.png" },
      zone: "z1",
      metadata: {},
      attributes: {},
    },
  ],
  edges: [],
  zones: [{ id: "z1", label: { en: "Z1" }, order: 0, elevation: 0, enclosed: false }],
};
const footprints: ZoneFootprint[] = [{ kind: "rect", id: "z1", x: 0, z: 0, width: 4, depth: 2 }];
const rect: Rect = { x: 0, z: 0, width: 4, depth: 2 };
/** A ray straight down onto the plane y = 0 at (x, z). */
const down = (x: number, z: number): Ray => ({ origin: { x, y: 10, z }, direction: { x: 0, y: -1, z: 0 } });

describe("zone gesture: drag threshold", () => {
  it("a move within 5 CSS pixels of the press is not a drag; beyond it is", () => {
    const g = beginMove("z1", rect, 0, { x: 100, y: 100 }, down(0, 0));
    if (g === null) throw new Error("the press ray meets the plane");
    expect(stepGesture(g, { x: 103, y: 104 }, down(1, 0), scenario, footprints, 0.5)).toBeNull();
    const step = stepGesture(g, { x: 110, y: 100 }, down(1, 0), scenario, footprints, 0.5);
    expect(step?.gesture.kind === "move" && step.gesture.dragging).toBe(true);
  });
});

describe("zone gesture: move", () => {
  it("snaps the center to the step, and the preview offset equals the command offset", () => {
    const g = beginMove("z1", rect, 0, { x: 0, y: 0 }, down(0, 0));
    if (g === null) throw new Error("the press ray meets the plane");
    const step = stepGesture(g, { x: 50, y: 0 }, down(2.3, 0.4), scenario, footprints, 1);
    if (step === null || step.preview === null) throw new Error("a drag gives a preview");
    expect(step.preview.zone.rect).toStrictEqual({ x: 2, z: 0, width: 4, depth: 2 });
    const command = finishGesture(step.gesture, scenario, footprints);
    expect(command).toStrictEqual({
      kind: "batch",
      commands: [
        { kind: "updateZone", id: "z1", changes: { area: { x: 2, z: 0, width: 4, depth: 2 } } },
        { kind: "updateNode", id: "n1", changes: { position: { x: 1 + 2, y: 1, z: 1 } } },
      ],
    });
  });

  it("a ray that misses the plane keeps the last value", () => {
    const g = beginMove("z1", rect, 0, { x: 0, y: 0 }, down(0, 0));
    if (g === null) throw new Error("the press ray meets the plane");
    const moved = stepGesture(g, { x: 50, y: 0 }, down(3, 0), scenario, footprints, 1);
    if (moved === null) throw new Error("a drag gives a step");
    const parallel: Ray = { origin: { x: 0, y: 1, z: 0 }, direction: { x: 1, y: 0, z: 0 } };
    const missed = stepGesture(moved.gesture, { x: 60, y: 0 }, parallel, scenario, footprints, 1);
    if (missed === null || missed.gesture.kind !== "move") throw new Error("expected a move step");
    expect(missed.gesture.last).toStrictEqual(moved.gesture.kind === "move" ? moved.gesture.last : null);
  });

  it("a release without a drag, or with the center unchanged, gives no command", () => {
    const g = beginMove("z1", rect, 0, { x: 0, y: 0 }, down(0, 0));
    if (g === null) throw new Error("the press ray meets the plane");
    expect(finishGesture(g, scenario, footprints)).toBeNull();
    const same = stepGesture(g, { x: 50, y: 0 }, down(0, 0), scenario, footprints, 1);
    if (same === null) throw new Error("a drag gives a step");
    expect(finishGesture(same.gesture, scenario, footprints)).toBeNull();
  });
});

describe("zone gesture: height", () => {
  it("with the camera straight above, the plane faces +z and the height follows the pointer, snapped", () => {
    const camera = { x: 0, y: 10, z: 0 };
    const press: Ray = { origin: { x: 0, y: 10, z: -5 }, direction: { x: 0, y: -1, z: 1 } };
    const g = beginHeight("z1", rect, 0, { x: 0, y: 0 }, press, camera);
    if (g === null || g.kind !== "height") throw new Error("the press meets the height plane");
    expect(g.normal).toStrictEqual({ x: 0, z: 1 });
    // The ray moves 2 units along the plane: the height goes from 5 to 7 (the pointer offset is 2 - 0), snapped to 0.5.
    const later: Ray = { origin: { x: 0, y: 10, z: -3 }, direction: { x: 0, y: -1, z: 1 } };
    const step = stepGesture(g, { x: 40, y: 0 }, later, scenario, footprints, 0.5);
    if (step === null || step.preview === null) throw new Error("a drag gives a preview");
    expect(step.preview.zone.elevation).toBe(2);
    expect(finishGesture(step.gesture, scenario, footprints)).toStrictEqual({
      kind: "batch",
      commands: [
        { kind: "updateZone", id: "z1", changes: { elevation: 2 } },
        { kind: "updateNode", id: "n1", changes: { position: { x: 1, y: 3, z: 1 } } },
      ],
    });
  });
});

describe("zone gesture: resize", () => {
  it("snaps the corner to the step, keeps the opposite corner, and previews the Zone with no Node", () => {
    const g = beginResize("z1", rect, 0, "se", { x: 0, y: 0 });
    const step = stepGesture(g, { x: 60, y: 0 }, down(2.3, 1.4), scenario, footprints, 1);
    if (step === null || step.preview === null) throw new Error("a drag gives a preview");
    // The south-east corner of (0, 0, 4, 2) is (2, 1); the hit (2.3, 1.4) snaps to (2, 1), so the size stays 4 by 2.
    expect(step.preview.zone.rect).toStrictEqual({ x: 0, z: 0, width: 4, depth: 2 });
    expect(step.preview.nodes.size).toBe(0);
    const command = finishGesture(step.gesture, scenario, footprints);
    expect(command).toBeNull();
  });

  it("gives the minimum size on the original side when the pointer crosses the fixed corner, and never flips", () => {
    const g = beginResize("z1", rect, 0, "nw", { x: 0, y: 0 });
    // The fixed corner is the south-east one at (2, 1). A pointer far to the south-east gives the minimum size.
    const step = stepGesture(g, { x: 60, y: 0 }, down(9, 9), scenario, footprints, 1);
    if (step === null || step.preview === null) throw new Error("a drag gives a preview");
    expect(step.preview.zone.rect).toStrictEqual({ x: 1.5, z: 0.5, width: 1, depth: 1 });
    const command = finishGesture(step.gesture, scenario, footprints);
    expect(command).toStrictEqual({ kind: "updateZone", id: "z1", changes: { area: { x: 1.5, z: 0.5, width: 1, depth: 1 } } });
  });

  it("a ray that misses the plane keeps the last corner", () => {
    const g = beginResize("z1", rect, 0, "se", { x: 0, y: 0 });
    const moved = stepGesture(g, { x: 60, y: 0 }, down(3, 2), scenario, footprints, 1);
    if (moved === null) throw new Error("a drag gives a step");
    const parallel: Ray = { origin: { x: 0, y: 1, z: 0 }, direction: { x: 1, y: 0, z: 0 } };
    const missed = stepGesture(moved.gesture, { x: 70, y: 0 }, parallel, scenario, footprints, 1);
    if (missed === null || missed.gesture.kind !== "resize" || moved.gesture.kind !== "resize") throw new Error("expected resize steps");
    expect(missed.gesture.last).toStrictEqual(moved.gesture.last);
  });

  it("a release without a drag gives no command", () => {
    const g = beginResize("z1", rect, 0, "se", { x: 0, y: 0 });
    expect(finishGesture(g, scenario, footprints)).toBeNull();
  });
});
