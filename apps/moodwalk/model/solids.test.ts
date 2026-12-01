import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { jsonEqual } from "../../../core/model/arbitraries.ts";
import { applyCommand } from "../../../core/model/commands.ts";
import { createHistory, executeCommand, undo } from "../../../core/model/history.ts";
import type { Node, Scenario, Zone } from "../../../core/model/scenario-schema.ts";
import type { ZoneFootprint } from "../../../core/view/helpers/settings-schema.ts";
import { solidBoardArb } from "./arbitraries.ts";
import { routeFootprints } from "./layout.ts";
import {
  MAX_SOLIDS,
  SOLID_DEFAULTS,
  addSolidCommand,
  countImages,
  countSolids,
  newSolidId,
  removeSolidCommand,
  type SolidKind,
} from "./solids.ts";
import { NODE_TYPE_BOX, NODE_TYPE_WALL } from "./names.ts";

function zone(id: string, order: number): Zone {
  return { id, label: { en: id }, order, elevation: 0, enclosed: false };
}

function rect(id: string, x: number, z: number): ZoneFootprint {
  return { kind: "rect", id, x, z, width: 8, depth: 4 };
}

function scenarioOf(nodes: Node[] = []): Scenario {
  return {
    schemaVersion: 1,
    id: "board",
    title: { en: "Board" },
    nodes,
    edges: [],
    zones: [zone("zone-1", 0), zone("zone-2", 1)],
  };
}

const FOOTPRINTS: ZoneFootprint[] = [rect("zone-1", 0, 0), rect("zone-2", 0, 5)];

function imageNode(id: string, zoneId: string): Node {
  return {
    id,
    type: "image",
    position: { x: 0, y: 1.3, z: 0 },
    rotation: { x: 0, y: Math.PI, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    front: { image: "sample:lamp" },
    zone: zoneId,
    metadata: {},
    attributes: { brightness: 0.5, temperature: 0 },
  };
}

/** Adds one Solid_Node through the real command path and checks that the command is accepted. */
function place(s: Scenario, kind: SolidKind, zoneId: string): Scenario {
  const added = addSolidCommand(s, kind, zoneId, FOOTPRINTS);
  if (!added.ok) throw new Error(`refused: ${added.reason}`);
  const next = applyCommand(s, added.command);
  if (!next.ok) throw new Error(JSON.stringify(next.errors));
  return next.scenario;
}

describe("solids: defaults", () => {
  it("gives the box and the wall their sizes and labels (FM2)", () => {
    expect(SOLID_DEFAULTS[NODE_TYPE_BOX]).toEqual({
      scale: { x: 1.2, y: 1.2, z: 1.2 },
      height: 1.2,
      label: { en: "Box", ja: "箱" },
    });
    expect(SOLID_DEFAULTS[NODE_TYPE_WALL]).toEqual({
      scale: { x: 4, y: 1.2, z: 0.2 },
      height: 1.2,
      label: { en: "Wall", ja: "壁" },
    });
  });

  it("stores the label and holds no image, back, edge, or value (R-APP2-20.9)", () => {
    const s = scenarioOf();
    const snapshot = JSON.stringify(s);
    const added = addSolidCommand(s, NODE_TYPE_WALL, "zone-1", FOOTPRINTS);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.command.kind).toBe("addNode");
    if (added.command.kind !== "addNode") return;
    const node = added.command.node;
    expect(node.type).toBe(NODE_TYPE_WALL);
    expect(node.zone).toBe("zone-1");
    expect(node.scale).toEqual({ x: 4, y: 1.2, z: 0.2 });
    expect(node.rotation).toEqual({ x: 0, y: 0, z: 0 });
    expect(node.front).toEqual({ text: { en: "Wall", ja: "壁" } });
    expect(node).not.toHaveProperty("back");
    expect(node.front).not.toHaveProperty("image");
    expect(node.metadata).toEqual({});
    expect(node.attributes).toEqual({});
    expect(JSON.stringify(s)).toBe(snapshot);
    const after = applyCommand(s, added.command);
    expect(after.ok).toBe(true);
    if (after.ok) expect(after.scenario.edges).toEqual([]);
  });
});

describe("solids: slots", () => {
  it("places the first box at the Zone center and the second one beside it", () => {
    const first = addSolidCommand(scenarioOf(), NODE_TYPE_BOX, "zone-1", FOOTPRINTS);
    expect(first.ok).toBe(true);
    if (!first.ok || first.command.kind !== "addNode") return;
    expect(first.command.node.position).toEqual({ x: 0, y: 0.6, z: 0 });

    const s = place(scenarioOf(), NODE_TYPE_BOX, "zone-1");
    const second = addSolidCommand(s, NODE_TYPE_BOX, "zone-1", FOOTPRINTS);
    expect(second.ok).toBe(true);
    if (!second.ok || second.command.kind !== "addNode") return;
    expect(second.command.node.position).toEqual({ x: 1.6, y: 0.6, z: 0 });
  });

  it("moves to the next layer when the Zone's fifteen slots are used", () => {
    let s = scenarioOf();
    for (let i = 0; i < 15; i += 1) s = place(s, NODE_TYPE_BOX, "zone-1");
    const next = addSolidCommand(s, NODE_TYPE_BOX, "zone-1", FOOTPRINTS);
    expect(next.ok).toBe(true);
    if (!next.ok || next.command.kind !== "addNode") return;
    const p = next.command.node.position;
    expect(p.x).toBe(0);
    expect(p.z).toBe(0);
    expect(p.y).toBeCloseTo(1.8);
  });

  it("returns unknown-zone for a Zone that does not exist", () => {
    expect(addSolidCommand(scenarioOf(), NODE_TYPE_BOX, "zone-9", FOOTPRINTS)).toEqual({
      ok: false,
      reason: "unknown-zone",
    });
  });
});

describe("solids: limit and counts", () => {
  it("refuses the 51st Solid_Node with limit and counts solids apart from images", () => {
    let s = scenarioOf([imageNode("image-1", "zone-2")]);
    for (let i = 0; i < MAX_SOLIDS; i += 1) {
      s = place(s, i % 2 === 0 ? NODE_TYPE_BOX : NODE_TYPE_WALL, "zone-1");
    }
    expect(countSolids(s)).toBe(50);
    expect(countImages(s)).toBe(1);
    expect(addSolidCommand(s, NODE_TYPE_BOX, "zone-1", FOOTPRINTS)).toEqual({ ok: false, reason: "limit" });
  });

  it("takes the smallest unused solid id over Node and Zone ids (FM3)", () => {
    const s = scenarioOf([imageNode("solid-1", "zone-1")]);
    expect(newSolidId(s)).toBe("solid-2");
    const withZone: Scenario = { ...s, zones: [...s.zones, zone("solid-2", 2)] };
    expect(newSolidId(withZone)).toBe("solid-3");
  });
});

describe("solids: removal", () => {
  it("returns null for an image and a remove command for a Solid_Node", () => {
    const s = scenarioOf([imageNode("image-1", "zone-1")]);
    expect(removeSolidCommand(s, "image-1")).toBeNull();
    expect(removeSolidCommand(s, "missing")).toBeNull();
    const withBox = place(s, NODE_TYPE_BOX, "zone-1");
    const boxId = withBox.nodes.find((n) => n.type === NODE_TYPE_BOX)?.id ?? "";
    expect(removeSolidCommand(withBox, boxId)).toEqual({ kind: "removeNode", id: boxId });
  });
});

describe("P-APP2-13 adding a solid and undoing it (solid half)", () => {
  // Feature: app-moodwalk, Property 13: Free-space board saves and loads unchanged, and the data rules hold
  // **Validates: Requirements 20.6, 17.5**
  it("P-APP2-13 undo after addSolidCommand gives a present deeply equal to the Board before", () => {
    fc.assert(
      fc.property(solidBoardArb, fc.constantFrom(NODE_TYPE_BOX, NODE_TYPE_WALL), (board, kind) => {
        const first = board.zones[0];
        if (first === undefined) throw new Error("boardArb gives at least two Zones");
        const created = createHistory(board, 100);
        expect(created.ok).toBe(true);
        if (!created.ok) return;

        const added = addSolidCommand(board, kind, first.id, routeFootprints(board.zones));
        if (countSolids(board) >= MAX_SOLIDS) {
          expect(added).toEqual({ ok: false, reason: "limit" });
          return;
        }
        expect(added.ok).toBe(true);
        if (!added.ok) return;

        const done = executeCommand(created.history, added.command);
        expect(done.ok).toBe(true);
        if (!done.ok) return;
        expect(countSolids(done.history.present)).toBe(countSolids(board) + 1);
        expect(jsonEqual(undo(done.history).present, board)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
