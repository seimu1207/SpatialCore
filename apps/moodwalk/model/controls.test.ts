import { describe, expect, it } from "vitest";
import { FEATURES } from "./features.ts";
import {
  CONTROL_IDS,
  HINT_EDITING_LOCKED,
  HINT_NEEDS_FOOTPRINTS,
  HINT_NEEDS_TWO_ZONES,
  HINT_SAME_PLACE,
  controlsFor,
  statusFor,
  type ControlId,
  type ControlsInput,
} from "./controls.ts";
import type { WalkReason } from "./walk.ts";

const base: ControlsInput = {
  walk: "idle",
  busy: false,
  past: 1,
  future: 1,
  hasSelection: true,
  solidSelected: false,
  canWalk: true,
  walkReason: "ok",
  zoneCount: 4,
  solidCount: 0,
  hasTarget: true,
  features: { solids: false, elevationField: false, zoneEditing: false },
};
const withSolids: ControlsInput = {
  ...base,
  features: { solids: true, elevationField: false, zoneEditing: false },
};
const EDITING: ControlId[] = [
  "addImages",
  "addZone",
  "removeZone",
  "removeImage",
  "rotateMode",
  "scaleMode",
  "undo",
  "redo",
  "settings",
  "mark",
];

describe("controlsFor", () => {
  it("enables every control that is allowed when idle with history and a selection", () => {
    const c = controlsFor(base);
    for (const id of EDITING) expect(c[id], id).toBe(true);
    expect(c.start).toBe(true);
    expect(c.pause).toBe(false);
    expect(c.resume).toBe(false);
    expect(c.stop).toBe(false);
  });

  it("returns every control id", () => {
    expect(Object.keys(controlsFor(base)).sort()).toEqual([...CONTROL_IDS].sort());
  });

  it("needs past for undo, future for redo, a selection for removeImage", () => {
    const c = controlsFor({ ...base, past: 0, future: 0, hasSelection: false });
    expect(c.undo).toBe(false);
    expect(c.redo).toBe(false);
    expect(c.removeImage).toBe(false);
    expect(c.addImages).toBe(true);
    expect(c.rotateMode).toBe(true);
    expect(c.scaleMode).toBe(true);
  });

  it("disables editing controls and start while playing or paused", () => {
    for (const walk of ["playing", "paused"] as const) {
      const c = controlsFor({ ...base, walk });
      for (const id of EDITING) expect(c[id], `${walk} ${id}`).toBe(false);
      expect(c.start).toBe(false);
    }
  });

  it("disables editing controls and start while busy", () => {
    const c = controlsFor({ ...base, busy: true });
    for (const id of EDITING) expect(c[id], id).toBe(false);
    expect(c.start).toBe(false);
  });

  it("enables editing again when the walk is finished", () => {
    const c = controlsFor({ ...base, walk: "finished" });
    for (const id of EDITING) expect(c[id], id).toBe(true);
    expect(c.start).toBe(true);
  });

  it("disables start when the Board cannot be walked", () => {
    expect(controlsFor({ ...base, canWalk: false, walkReason: "few-zones", zoneCount: 1 }).start).toBe(false);
    expect(controlsFor({ ...base, canWalk: false, walkReason: "no-footprint" }).start).toBe(false);
  });

  it("enables pause, resume, stop only in their Walk_States", () => {
    const pick = (walk: ControlsInput["walk"]) => {
      const c = controlsFor({ ...base, walk });
      return [c.pause, c.resume, c.stop];
    };
    expect(pick("idle")).toEqual([false, false, false]);
    expect(pick("playing")).toEqual([true, false, true]);
    expect(pick("paused")).toEqual([false, true, true]);
    expect(pick("finished")).toEqual([false, false, true]);
  });

  it("keeps the viewpoint buttons always enabled", () => {
    for (const walk of ["idle", "playing", "paused", "finished"] as const) {
      for (const busy of [false, true]) {
        const c = controlsFor({ ...base, walk, busy, canWalk: false });
        expect(c.overview).toBe(true);
        expect(c.visitor).toBe(true);
      }
    }
  });
});

describe("controlsFor: solid controls", () => {
  const SOLID_CONTROLS: ControlId[] = ["addBox", "addWall"];

  it("enables addBox, addWall with a target Zone and fewer than 50 solids, with the feature on", () => {
    const c = controlsFor({ ...withSolids, solidCount: 49 });
    for (const id of SOLID_CONTROLS) expect(c[id], id).toBe(true);
    expect(c.removeSolid).toBe(false); // no Solid_Node selected
  });

  it("enables removeSolid only with a selected Solid_Node", () => {
    expect(controlsFor({ ...withSolids, solidSelected: true }).removeSolid).toBe(true);
    expect(controlsFor({ ...withSolids, solidSelected: false }).removeSolid).toBe(false);
  });

  it("keeps the solid controls disabled while features.solids is false", () => {
    const c = controlsFor({ ...base, solidSelected: true });
    for (const id of [...SOLID_CONTROLS, "removeSolid"] as const) expect(c[id], id).toBe(false);
  });

  it("disables the solid controls while playing or paused", () => {
    for (const walk of ["playing", "paused"] as const) {
      const c = controlsFor({ ...withSolids, walk, solidSelected: true });
      for (const id of [...SOLID_CONTROLS, "removeSolid"] as const) expect(c[id], `${walk} ${id}`).toBe(false);
    }
  });

  it("disables the solid controls while images are being added (busy)", () => {
    const c = controlsFor({ ...withSolids, busy: true, solidSelected: true });
    for (const id of [...SOLID_CONTROLS, "removeSolid"] as const) expect(c[id], id).toBe(false);
  });

  it("disables addBox and addWall with no target Zone", () => {
    const c = controlsFor({ ...withSolids, hasTarget: false });
    expect(c.addBox).toBe(false);
    expect(c.addWall).toBe(false);
  });

  it("disables addBox and addWall at 50 solids", () => {
    const c = controlsFor({ ...withSolids, solidCount: 50 });
    expect(c.addBox).toBe(false);
    expect(c.addWall).toBe(false);
  });

  it("keeps removeImage tied to an Image_Node selection, not to a solid one", () => {
    const c = controlsFor({ ...withSolids, hasSelection: false, solidSelected: true });
    expect(c.removeImage).toBe(false);
    expect(c.removeSolid).toBe(true);
  });
});

describe("controlsFor: elevation control", () => {
  const withElevation: ControlsInput = {
    ...base,
    features: { solids: false, elevationField: true, zoneEditing: false },
  };

  it("enables the elevation field when idle with a target Zone and the flag on", () => {
    expect(controlsFor(withElevation).elevation).toBe(true);
  });

  it("disables the elevation field while playing or paused", () => {
    for (const walk of ["playing", "paused"] as const) {
      expect(controlsFor({ ...withElevation, walk }).elevation, walk).toBe(false);
    }
  });

  it("disables the elevation field while images are being added (busy)", () => {
    expect(controlsFor({ ...withElevation, busy: true }).elevation).toBe(false);
  });

  it("disables the elevation field with no target Zone", () => {
    expect(controlsFor({ ...withElevation, hasTarget: false }).elevation).toBe(false);
  });

  it("keeps the elevation field disabled while elevationField is off", () => {
    expect(controlsFor(base).elevation).toBe(false);
  });
});

describe("controlsFor and statusFor: walkReason", () => {
  const reasons: WalkReason[] = ["ok", "few-zones", "no-footprint", "same-place"];

  it("enables Start walkthrough exactly when walkReason is ok", () => {
    for (const walkReason of reasons) {
      expect(controlsFor({ ...base, walkReason }).start, walkReason).toBe(walkReason === "ok");
    }
  });

  it("disables Start walkthrough for same-place even when canWalk is true", () => {
    const input: ControlsInput = { ...base, canWalk: true, walkReason: "same-place" };
    expect(controlsFor(input).start).toBe(false);
    expect(statusFor(input)).toStrictEqual(HINT_SAME_PLACE);
  });

  it("gives the matching hint for each walkReason", () => {
    expect(statusFor({ ...base, walkReason: "few-zones" })).toStrictEqual(HINT_NEEDS_TWO_ZONES);
    expect(statusFor({ ...base, walkReason: "no-footprint" })).toStrictEqual(HINT_NEEDS_FOOTPRINTS);
    expect(statusFor({ ...base, walkReason: "same-place" })).toStrictEqual(HINT_SAME_PLACE);
    expect(statusFor({ ...base, walkReason: "ok" })).toBeNull();
  });

  it("gives the same-place wording approved for R-APP2-21.2", () => {
    expect(HINT_SAME_PLACE.en).toBe(
      "Two zones share the same place and height, so the walkthrough cannot start.",
    );
    expect(HINT_SAME_PLACE.ja.length).toBeGreaterThan(0);
  });

  it("gives no walk hint while walking, whatever the walkReason", () => {
    const s = statusFor({ ...base, walk: "playing", walkReason: "same-place" });
    expect(s).toStrictEqual(HINT_EDITING_LOCKED);
  });

});

describe("statusFor", () => {
  it("gives the editing hint while playing and paused", () => {
    for (const walk of ["playing", "paused"] as const) {
      expect(statusFor({ ...base, walk })?.en).toBe(
        "The board cannot be edited during a walkthrough.",
      );
    }
  });

  it("gives the 2-zone hint for a Board with fewer than 2 zones", () => {
    const s = statusFor({ ...base, canWalk: false, walkReason: "few-zones", zoneCount: 1 });
    expect(s?.en).toBe("The walkthrough needs at least 2 zones.");
    expect(s?.ja.length).toBeGreaterThan(0);
  });

  it("gives the footprint hint for a zone without a footprint", () => {
    expect(statusFor({ ...base, canWalk: false, walkReason: "no-footprint", zoneCount: 3 })?.en).toBe(
      "The walkthrough needs a floor area for every zone.",
    );
  });

  it("gives no hint otherwise", () => {
    expect(statusFor(base)).toBeNull();
    expect(statusFor({ ...base, walk: "finished" })).toBeNull();
    expect(statusFor({ ...base, busy: true })).toBeNull();
  });
});

describe("focusZone (R-APP2-25.5)", () => {
  const base = {
    walk: "idle" as const,
    busy: false,
    past: 0,
    future: 0,
    hasSelection: false,
    solidSelected: false,
    canWalk: true,
    walkReason: "ok" as const,
    zoneCount: 2,
    solidCount: 0,
    hasTarget: true,
    features: FEATURES,
  };

  it("is enabled when no walk plays or is paused, the Board is not busy, and a target Zone exists", () => {
    expect(controlsFor(base).focusZone).toBe(true);
    expect(controlsFor({ ...base, walk: "finished" }).focusZone).toBe(true);
  });

  it("is disabled while the walkthrough plays or is paused", () => {
    expect(controlsFor({ ...base, walk: "playing" }).focusZone).toBe(false);
    expect(controlsFor({ ...base, walk: "paused" }).focusZone).toBe(false);
  });

  it("is disabled while the Board is busy adding an image", () => {
    expect(controlsFor({ ...base, busy: true }).focusZone).toBe(false);
  });

  it("is disabled when no target Zone exists", () => {
    expect(controlsFor({ ...base, hasTarget: false }).focusZone).toBe(false);
  });

  it("is a control id of CONTROL_IDS", () => {
    expect(CONTROL_IDS).toContain("focusZone");
  });
});