import { describe, expect, it } from "vitest";
import { canStartZoneGesture, type ZoneGestureView } from "./zone-gesture-rules.ts";

const ok: ZoneGestureView = {
  editMode: "edit",
  zoneEditing: true,
  selection: { kind: "zone" },
  connect: null,
  walk: { state: "idle" },
};

describe("canStartZoneGesture", () => {
  it("allows a Zone Gesture when every condition holds", () => {
    expect(canStartZoneGesture(ok)).toBe(true);
    expect(canStartZoneGesture({ ...ok, walk: { state: "finished" } })).toBe(true);
  });

  it("refuses when view mode, Zone_Editing off, no Zone selected, or connect on", () => {
    expect(canStartZoneGesture({ ...ok, editMode: "view" })).toBe(false);
    expect(canStartZoneGesture({ ...ok, zoneEditing: false })).toBe(false);
    expect(canStartZoneGesture({ ...ok, selection: null })).toBe(false);
    expect(canStartZoneGesture({ ...ok, selection: { kind: "node" } })).toBe(false);
    expect(canStartZoneGesture({ ...ok, connect: { edgeType: "key", first: null } })).toBe(false);
  });

  it("refuses while the walkthrough plays or is paused", () => {
    expect(canStartZoneGesture({ ...ok, walk: { state: "playing" } })).toBe(false);
    expect(canStartZoneGesture({ ...ok, walk: { state: "paused" } })).toBe(false);
  });
});
