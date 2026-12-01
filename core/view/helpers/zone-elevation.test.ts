import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { scenarioArb, jsonEqual } from "../../model/arbitraries.ts";
import { applyCommand } from "../../model/commands.ts";
import { createHistory, executeCommand, undo } from "../../model/history.ts";
import type { Node, Scenario } from "../../model/scenario-schema.ts";
import { footprintsArb, zoneGestureArb } from "./arbitraries.ts";
import { effectiveFootprints } from "./effective-footprints.ts";
import { zoneElevationCommand, zoneElevationPreview } from "./zone-elevation.ts";

function node(id: string, zone: string | undefined, y: number): Node {
  return {
    id,
    type: "card",
    position: { x: 1, y, z: 3 },
    rotation: { x: 0.1, y: 0.2, z: 0.3 },
    scale: { x: 1, y: 2, z: 3 },
    front: { text: { en: id } },
    ...(zone === undefined ? {} : { zone }),
    metadata: {},
    attributes: {},
  };
}

function scenario(nodes: Node[]): Scenario {
  return {
    schemaVersion: 1,
    id: "s",
    title: { en: "T" },
    nodes,
    edges: [],
    zones: [
      { id: "z1", label: { en: "Area A" }, order: 0, elevation: 2, enclosed: false },
      { id: "z2", label: { en: "Area B" }, order: 1, elevation: 0, enclosed: true },
    ],
  };
}

describe("zoneElevationCommand", () => {
  it("gives one updateZone when no Node is carried", () => {
    const s = scenario([node("n1", undefined, 5)]);
    expect(zoneElevationCommand(s, "z1", 4)).toEqual({
      kind: "updateZone",
      id: "z1",
      changes: { elevation: 4 },
    });
  });

  it("gives a batch of updateZone then one updateNode per Carried_Node, in nodes order", () => {
    const s = scenario([node("n2", "z1", 5), node("n1", undefined, 9), node("n3", "z1", 6)]);
    expect(zoneElevationCommand(s, "z1", 4)).toEqual({
      kind: "batch",
      commands: [
        { kind: "updateZone", id: "z1", changes: { elevation: 4 } },
        { kind: "updateNode", id: "n2", changes: { position: { x: 1, y: 7, z: 3 } } },
        { kind: "updateNode", id: "n3", changes: { position: { x: 1, y: 8, z: 3 } } },
      ],
    });
  });

  it("moves a Node carried by the Zone whatever its type, attributes, or metadata", () => {
    const hidden: Node = { ...node("n4", "z1", 1), type: "other", attributes: { weight: 7 } };
    const s = scenario([hidden]);
    const cmd = zoneElevationCommand(s, "z1", 3);
    expect(cmd).toEqual({
      kind: "batch",
      commands: [
        { kind: "updateZone", id: "z1", changes: { elevation: 3 } },
        { kind: "updateNode", id: "n4", changes: { position: { x: 1, y: 2, z: 3 } } },
      ],
    });
  });

  it("returns null for an unknown Zone, an equal elevation, or a non-finite elevation", () => {
    const s = scenario([node("n1", "z1", 5)]);
    expect(zoneElevationCommand(s, "missing", 4)).toBeNull();
    expect(zoneElevationCommand(s, "z1", 2)).toBeNull();
    expect(zoneElevationCommand(s, "z1", Number.NaN)).toBeNull();
    expect(zoneElevationCommand(s, "z1", Number.POSITIVE_INFINITY)).toBeNull();
  });
  it("returns null when a Carried_Node's shifted y overflows to a non-finite number", () => {
    const s = scenario([node("n1", "z1", Number.MAX_VALUE), node("n2", undefined, 1)]);
    expect(zoneElevationCommand(s, "z1", 1e308)).toBeNull();
  });

  it("does not snap the elevation", () => {
    const s = scenario([]);
    expect(zoneElevationCommand(s, "z1", 2.37)).toEqual({
      kind: "updateZone",
      id: "z1",
      changes: { elevation: 2.37 },
    });
  });

  it("returns a command that the Scenario applier accepts", () => {
    const s = scenario([node("n2", "z1", 5), node("n1", undefined, 9)]);
    const cmd = zoneElevationCommand(s, "z1", -1.5);
    expect(cmd).not.toBeNull();
    if (cmd === null) return;
    const result = applyCommand(s, cmd);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenario.zones[0]?.elevation).toBe(-1.5);
    expect(result.scenario.nodes.map((n) => n.position.y)).toEqual([1.5, 9]);
  });
});

// Feature: core-view, Property 16: P-VIEW-16 elevation (zone elevation command)
describe("P-VIEW-16 elevation: zoneElevationCommand", () => {
  // **Validates: Requirements 29.3, 29.5, 29.7**
  const caseArb = scenarioArb.chain((scenario) => zoneGestureArb(scenario).map((g) => ({ scenario, ...g })));
  const within = (actual: number, expected: number): boolean => Math.abs(actual - expected) <= 1e-9 * (1 + Math.abs(expected));

  it("is exact, accepted, undone in one step, and null when the elevation is unchanged", () => {
    fc.assert(
      fc.property(caseArb, ({ scenario, zoneId, elevation }) => {
        const zone = scenario.zones.find((z) => z.id === zoneId);
        const cmd = zoneElevationCommand(scenario, zoneId, elevation);
        // A Carried_Node whose shifted `y` overflows to a non-finite number makes the helper return null.
        const overflows =
          zone !== undefined &&
          scenario.nodes.some((n) => n.zone === zoneId && !Number.isFinite(n.position.y + (elevation - zone.elevation)));
        if (zone === undefined || elevation === zone.elevation || overflows) {
          expect(cmd).toBeNull();
          return;
        }
        expect(cmd).not.toBeNull();
        if (cmd === null) return;
        const dy = elevation - zone.elevation;

        const created = createHistory(scenario);
        expect(created.ok).toBe(true);
        if (!created.ok) return;
        const executed = executeCommand(created.history, cmd);
        expect(executed.ok).toBe(true);
        if (!executed.ok) return;
        const after = executed.history.present;

        // Only the Zone's elevation differs, and it is set exactly.
        expect(after.zones.length).toBe(scenario.zones.length);
        scenario.zones.forEach((z, i) => {
          const actual = after.zones[i];
          if (actual === undefined) throw new Error("zone missing after the command");
          expect(jsonEqual(actual, z.id === zoneId ? { ...z, elevation } : z)).toBe(true);
        });
        expect(jsonEqual(after.edges, scenario.edges)).toBe(true);

        // Carried Nodes shift in y by the same offset; every other field of every Node is unchanged.
        expect(after.nodes.length).toBe(scenario.nodes.length);
        scenario.nodes.forEach((n, i) => {
          const a = after.nodes[i];
          if (a === undefined) throw new Error("node missing after the command");
          expect(a.id).toBe(n.id);
          if (n.zone === zoneId) {
            expect(within(a.position.y, n.position.y + dy)).toBe(true);
            expect(jsonEqual({ ...a, position: { ...a.position, y: 0 } }, { ...n, position: { ...n.position, y: 0 } })).toBe(true);
          } else {
            expect(jsonEqual(a, n)).toBe(true);
          }
        });

        // One undo returns the input, and exactly one entry joins `past`.
        const undone = undo(executed.history);
        expect(jsonEqual(undone.present, scenario)).toBe(true);
        expect(executed.history.past.length).toBe(created.history.past.length + 1);
      }),
      { numRuns: 200 },
    );
  });
});

// Feature: core-view, Property 16: P-VIEW-16 elevation (preview equals the command)
describe("P-VIEW-16 elevation: zoneElevationPreview", () => {
  it("is null exactly when the command is null or the Zone has no rect, and otherwise shows the command's poses", () => {
    const caseArb = scenarioArb.chain((s) =>
      fc.tuple(fc.constant(s), footprintsArb(s), zoneGestureArb(s)),
    );
    fc.assert(
      fc.property(caseArb, ([s, fps, g]) => {
        const footprints = effectiveFootprints(s, { zoneFootprints: fps });
        const cmd = zoneElevationCommand(s, g.zoneId, g.elevation);
        const hasRect = footprints.some((f) => f.id === g.zoneId && f.kind === "rect");
        const preview = zoneElevationPreview(s, footprints, g.zoneId, g.elevation);
        expect(preview === null).toBe(cmd === null || !hasRect);
        if (preview === null || cmd === null || cmd.kind !== "batch") return;
        expect(preview.zone.elevation).toBe(g.elevation);
        for (const c of cmd.commands) {
          if (c.kind !== "updateNode") continue;
          expect(preview.nodes.get(c.id)).toStrictEqual({ position: c.changes.position });
        }
      }),
      { numRuns: 100 },
    );
  });
});