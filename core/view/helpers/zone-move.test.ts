import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { jsonEqual, scenarioArb } from "../../model/arbitraries.ts";
import { createHistory, executeCommand, undo } from "../../model/history.ts";
import type { Node, Scenario } from "../../model/scenario-schema.ts";
import { boundedArb, footprintsArb } from "./arbitraries.ts";
import { effectiveFootprints } from "./effective-footprints.ts";
import type { ZoneFootprint } from "./settings-schema.ts";
import { zoneMoveCommand, zoneMovePreview } from "./zone-move.ts";
import { rectOf, type Rect } from "./zone-rect.ts";

/** A center that is free (not on the step grid) or on the 0.25 grid, so snapped and unsnapped values both occur. */
const centerArb = fc.oneof(
  fc.record({ x: boundedArb, z: boundedArb }),
  fc.record({
    x: fc.integer({ min: -40, max: 40 }).map((i) => i * 0.25),
    z: fc.integer({ min: -40, max: 40 }).map((i) => i * 0.25),
  }),
);

const caseArb = scenarioArb.chain((s) =>
  fc.tuple(fc.constant(s), footprintsArb(s)).chain(([scenario, fps]) => {
    const effective = effectiveFootprints(scenario, { zoneFootprints: fps });
    const ids = effective.map((f) => f.id);
    const zoneArb = ids.length > 0 ? fc.constantFrom(...ids) : fc.constant("missing");
    // `null` asks for the zone's current center, which must give no command.
    return fc.tuple(fc.constant({ scenario, effective }), zoneArb, fc.option(centerArb, { nil: null }));
  }),
);

/** The Scenario the move must give: the Zone's `area` and each Carried_Node's `x` and `z` shifted by the same offset. */
function expectedAfterMove(s: Scenario, zoneId: string, r: Rect, target: { x: number; z: number }): Scenario {
  const dx = target.x - r.x;
  const dz = target.z - r.z;
  return {
    ...s,
    zones: s.zones.map((z) =>
      z.id === zoneId ? { ...z, area: { x: target.x, z: target.z, width: r.width, depth: r.depth } } : z,
    ),
    nodes: s.nodes.map((n): Node =>
      n.zone === zoneId ? { ...n, position: { x: n.position.x + dx, y: n.position.y, z: n.position.z + dz } } : n,
    ),
  };
}

// Feature: core-view, Property 16: P-VIEW-16 move
describe("P-VIEW-16 move: zoneMoveCommand", () => {
  // **Validates: Requirements 27.1, 27.3, 27.5, 27.6, 27.11, 29.1, 29.3, 29.4**
  it("is accepted, changes only the Zone area and the carried x and z, undoes in one step, and is null when nothing changes", () => {
    fc.assert(
      fc.property(caseArb, ([{ scenario, effective }, zoneId, pick]) => {
        const footprint: ZoneFootprint | undefined = effective.find((f) => f.id === zoneId);
        const r = footprint === undefined ? null : rectOf(footprint);
        const zoneKnown = scenario.zones.some((z) => z.id === zoneId);
        const current = r === null ? { x: 0, z: 0 } : { x: r.x, z: r.z };
        const target = pick ?? current;
        const cmd = zoneMoveCommand(scenario, effective, zoneId, target);

        if (r === null || !zoneKnown || (target.x === r.x && target.z === r.z)) {
          expect(cmd).toBeNull();
          return;
        }
        const dx = target.x - r.x;
        const dz = target.z - r.z;
        const overflows = scenario.nodes.some(
          (n) => n.zone === zoneId && !(Number.isFinite(n.position.x + dx) && Number.isFinite(n.position.z + dz)),
        );
        if (overflows || !Number.isFinite(dx) || !Number.isFinite(dz)) {
          expect(cmd).toBeNull();
          return;
        }
        if (cmd === null) throw new Error("a valid move gave no command");

        const before = createHistory(scenario);
        if (!before.ok) throw new Error("the generated Scenario is not valid");
        const result = executeCommand(before.history, cmd);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(jsonEqual(result.history.present, expectedAfterMove(scenario, zoneId, r, target))).toBe(true);
        expect(result.history.past.length).toBe(before.history.past.length + 1);
        expect(jsonEqual(undo(result.history).present, scenario)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it("gives the preview that the command would make, with the same poses (FV11)", () => {
    fc.assert(
      fc.property(caseArb, ([{ scenario, effective }, zoneId, pick]) => {
        const footprint = effective.find((f) => f.id === zoneId);
        const r = footprint === undefined ? null : rectOf(footprint);
        const target = pick ?? (r === null ? { x: 0, z: 0 } : { x: r.x, z: r.z });
        const cmd = zoneMoveCommand(scenario, effective, zoneId, target);
        const preview = zoneMovePreview(scenario, effective, zoneId, target);
        expect(preview === null).toBe(cmd === null);
        if (preview === null || cmd === null || cmd.kind !== "batch") return;
        for (const c of cmd.commands) {
          if (c.kind !== "updateNode") continue;
          expect(preview.nodes.get(c.id)).toStrictEqual({ position: c.changes.position });
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe("zoneMoveCommand examples", () => {
  const node = (id: string, zone: string | undefined, x: number): Node => ({
    id,
    type: "card",
    position: { x, y: 1, z: 3 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    front: { text: { en: id } },
    ...(zone === undefined ? {} : { zone }),
    metadata: {},
    attributes: {},
  });
  const base: Scenario = {
    schemaVersion: 1,
    id: "s",
    title: { en: "T" },
    nodes: [node("n2", "z1", 1), node("n1", undefined, 9), node("n3", "z1", 2)],
    edges: [],
    zones: [
      { id: "z1", label: { en: "Area A" }, order: 0, elevation: 2, enclosed: false },
      { id: "z2", label: { en: "Area B" }, order: 1, elevation: 0, enclosed: true },
    ],
  };
  const fps: ZoneFootprint[] = [
    { kind: "rect", id: "z1", x: 0, z: 0, width: 4, depth: 2 },
    { kind: "ring", id: "z2", x: 9, z: 9, innerRadius: 1, outerRadius: 3 },
  ];

  it("gives a batch in nodes order, with the Zone area and each carried x and z moved", () => {
    expect(zoneMoveCommand(base, fps, "z1", { x: 2.37, z: -1 })).toStrictEqual({
      kind: "batch",
      commands: [
        { kind: "updateZone", id: "z1", changes: { area: { x: 2.37, z: -1, width: 4, depth: 2 } } },
        { kind: "updateNode", id: "n2", changes: { position: { x: 1 + 2.37, y: 1, z: 3 + -1 } } },
        { kind: "updateNode", id: "n3", changes: { position: { x: 2 + 2.37, y: 1, z: 3 + -1 } } },
      ],
    });
  });

  it("gives the updateZone alone when no Node is carried", () => {
    const withoutNodes: ZoneFootprint[] = [
      { kind: "rect", id: "z1", x: 0, z: 0, width: 4, depth: 2 },
      { kind: "rect", id: "z2", x: 9, z: 9, width: 1, depth: 1 },
    ];
    expect(zoneMoveCommand(base, withoutNodes, "z2", { x: 5, z: 5 })).toStrictEqual({
      kind: "updateZone",
      id: "z2",
      changes: { area: { x: 5, z: 5, width: 1, depth: 1 } },
    });
  });

  it("returns null for a ring footprint, an unchanged center, a non-finite center, or an unknown Zone", () => {
    expect(zoneMoveCommand(base, fps, "z2", { x: 1, z: 1 })).toBeNull();
    expect(zoneMoveCommand(base, fps, "z1", { x: 0, z: 0 })).toBeNull();
    expect(zoneMoveCommand(base, fps, "z1", { x: Number.NaN, z: 0 })).toBeNull();
    expect(zoneMoveCommand(base, fps, "missing", { x: 1, z: 1 })).toBeNull();
  });
});
