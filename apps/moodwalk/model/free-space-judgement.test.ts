import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sumAttribute } from "../../../core/model/series.ts";
import { jsonEqual } from "../../../core/model/arbitraries.ts";
import { applyCommand, type EditCommand } from "../../../core/model/commands.ts";
import { createHistory, executeCommand, undo } from "../../../core/model/history.ts";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { zoneElevationCommand } from "../../../core/view/helpers/zone-elevation.ts";
import { zoneMoveCommand } from "../../../core/view/helpers/zone-move.ts";
import { zoneResizeCommand } from "../../../core/view/helpers/zone-resize.ts";
import { checkFreeSpace, judgeZoneStep } from "./free-space.ts";
import { elevationBoardArb, freeBoardArb, gestureResultArb, marksArb, settingsArb, solidBoardArb } from "./arbitraries.ts";
import { loadBoardData } from "./board-data.ts";
import { BUNDLED } from "./bundled.ts";
import { appFootprints, routeFootprints } from "./layout.ts";
import { ATTR_BRIGHTNESS, ATTR_TEMPERATURE, NODE_TYPE_BOX, NODE_TYPE_WALL } from "./names.ts";
import { checkMood } from "./shift-check.ts";
import { addSolidCommand, isSolidType, removeSolidCommand, type SolidKind } from "./solids.ts";

const DATA = loadBoardData(BUNDLED);
if (!DATA.ok) throw new Error("the bundled board must load");
const RULES = DATA.data.rules;

type OpKind = "add" | "remove" | "move" | "rotate" | "scale" | "rezone";

type OpDraw = {
  kind: OpKind;
  solid: SolidKind;
  pick: number;
  zonePick: number;
  vec: [number, number, number];
};

const opDrawArb: fc.Arbitrary<OpDraw> = fc.record({
  kind: fc.constantFrom<OpKind>("add", "remove", "move", "rotate", "scale", "rezone"),
  solid: fc.constantFrom<SolidKind>(NODE_TYPE_BOX, NODE_TYPE_WALL),
  pick: fc.nat({ max: 1000 }),
  zonePick: fc.nat({ max: 1000 }),
  vec: fc.tuple(
    fc.double({ min: -3, max: 3, noNaN: true }),
    fc.double({ min: -3, max: 3, noNaN: true }),
    fc.double({ min: -3, max: 3, noNaN: true }),
  ),
});

function pickOf<T>(list: readonly T[], index: number): T | undefined {
  return list.length === 0 ? undefined : list[index % list.length];
}

/** Applies one solid operation and returns the new Scenario (the same Scenario when the operation is refused). */
function applyDraw(board: Scenario, d: OpDraw): Scenario {
  const solids = board.nodes.filter((n) => isSolidType(n.type));
  const target = pickOf(solids, d.pick);
  const zone = pickOf(board.zones, d.zonePick);
  const [dx, dy, dz] = d.vec;
  let command: EditCommand | null = null;
  switch (d.kind) {
    case "add": {
      if (zone === undefined) return board;
      const added = addSolidCommand(board, d.solid, zone.id, routeFootprints(board.zones));
      if (added.ok) command = added.command;
      break;
    }
    case "remove":
      if (target !== undefined) command = removeSolidCommand(board, target.id);
      break;
    case "move":
      if (target !== undefined) {
        const p = target.position;
        command = { kind: "updateNode", id: target.id, changes: { position: { x: p.x + dx, y: p.y + dy, z: p.z + dz } } };
      }
      break;
    case "rotate":
      if (target !== undefined) {
        const r = target.rotation;
        command = { kind: "updateNode", id: target.id, changes: { rotation: { x: r.x + dx, y: r.y + dy, z: r.z + dz } } };
      }
      break;
    case "scale":
      if (target !== undefined) {
        command = {
          kind: "updateNode",
          id: target.id,
          changes: { scale: { x: 0.5 + Math.abs(dx), y: 0.5 + Math.abs(dy), z: 0.5 + Math.abs(dz) } },
        };
      }
      break;
    case "rezone":
      if (target !== undefined && zone !== undefined) {
        command = { kind: "updateNode", id: target.id, changes: { zone: zone.id } };
      }
      break;
  }
  if (command === null) return board;
  const applied = applyCommand(board, command);
  if (!applied.ok) throw new Error(`solid command rejected: ${JSON.stringify(applied.errors)}`);
  return applied.scenario;
}

describe("P-APP2-17 free space changes no judgement (solid half)", () => {
  // Feature: app-moodwalk, Property 17: Free space changes no judgement
  // **Validates: Requirements 17.2, 17.5, 20.2, 20.3, 20.6, 22.1, 22.2, 22.3**
  it("P-APP2-17 adding, removing, moving, rotating, scaling, or re-zoning a Solid_Node changes no judgement", () => {
    fc.assert(
      fc.property(
        solidBoardArb.chain((board) =>
          fc.tuple(
            fc.constant(board),
            settingsArb,
            marksArb(board.zones),
            fc.array(opDrawArb, { minLength: 1, maxLength: 5 }),
          ),
        ),
        ([board, settings, marks, draws]) => {
          const before = checkMood(board, settings, marks, RULES);
          expect(before.ok).toBe(true);
          const sumBefore = [ATTR_BRIGHTNESS, ATTR_TEMPERATURE].map((a) => sumAttribute(board, {}, a));

          let next = board;
          for (const d of draws) next = applyDraw(next, d);

          const after = checkMood(next, settings, marks, RULES);
          expect(after.ok).toBe(true);
          if (before.ok && after.ok) expect(after.value).toStrictEqual(before.value);

          // Solid_Nodes own no attribute, so the sums and counts of the Nodes stay the same.
          const sumAfter = [ATTR_BRIGHTNESS, ATTR_TEMPERATURE].map((a) => sumAttribute(next, {}, a));
          expect(sumAfter).toStrictEqual(sumBefore);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// --- Task 19.4: elevation halves of P-APP2-14 and P-APP2-17 ---

/** A Zone index and a finite raw elevation for one elevation change. */
const elevationDrawArb = fc.record({
  index: fc.nat({ max: 1000 }),
  raw: fc.double({ min: -3, max: 3, noNaN: true }),
});

/** The raw elevation, nudged by 1 when it equals the stored one, so the command is never a no-op. */
function freshElevation(stored: number, raw: number): number {
  return raw === stored ? raw + 1 : raw;
}

describe("P-APP2-14 a Zone move is one atomic undoable step that moves its members and changes no judgement (elevation half)", () => {
  // Feature: app-moodwalk, Property 14: P-APP2-14 a Zone move is one atomic undoable step (elevation half)
  // **Validates: Requirements 19.1, 19.3, 22.1, 22.3**
  it("P-APP2-14 a zoneElevationCommand is one undoable step that shifts the members' y by the elevation offset and changes no judgement", () => {
    fc.assert(
      fc.property(
        elevationBoardArb.chain((board) =>
          fc.tuple(
            fc.constant(board),
            fc.nat({ max: board.zones.length - 1 }),
            fc.double({ min: -3, max: 3, noNaN: true }),
            settingsArb,
            marksArb(board.zones),
          ),
        ),
        ([board, index, raw, settings, marks]) => {
          const zone = board.zones[index];
          if (zone === undefined) throw new Error("the index is inside the Zones");
          const elevation = freshElevation(zone.elevation, raw);
          const offset = elevation - zone.elevation;

          const command = zoneElevationCommand(board, zone.id, elevation);
          expect(command).not.toBeNull();
          if (command === null) return;

          const created = createHistory(board, 100);
          expect(created.ok).toBe(true);
          if (!created.ok) return;
          const done = executeCommand(created.history, command);
          expect(done.ok).toBe(true);
          if (!done.ok) return;
          expect(done.history.past.length).toBe(created.history.past.length + 1);

          // The result differs from the Board only in the Zone's elevation and the y of its members, by the same offset.
          const expected: Scenario = {
            ...board,
            zones: board.zones.map((z) => (z.id === zone.id ? { ...z, elevation } : z)),
            nodes: board.nodes.map((n) =>
              n.zone === zone.id ? { ...n, position: { ...n.position, y: n.position.y + offset } } : n,
            ),
          };
          expect(jsonEqual(done.history.present, expected)).toBe(true);

          // One undo returns the Board.
          expect(jsonEqual(undo(done.history).present, board)).toBe(true);

          // The Mood report before and after is deeply equal.
          const before = checkMood(board, settings, marks, RULES);
          const after = checkMood(done.history.present, settings, marks, RULES);
          expect(before.ok).toBe(true);
          expect(after.ok).toBe(true);
          if (before.ok && after.ok) expect(after.value).toStrictEqual(before.value);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("P-APP2-17 free space changes no judgement (elevation half)", () => {
  // Feature: app-moodwalk, Property 17: Free space changes no judgement
  // **Validates: Requirements 19.1, 19.3, 22.1, 22.3**
  it("P-APP2-17 changing the elevation of any Route_Zone leaves the Mood report deeply equal and the marks valid", () => {
    fc.assert(
      fc.property(
        elevationBoardArb.chain((board) =>
          fc.tuple(
            fc.constant(board),
            settingsArb,
            marksArb(board.zones),
            fc.array(elevationDrawArb, { minLength: 1, maxLength: 4 }),
          ),
        ),
        ([board, settings, marks, draws]) => {
          const before = checkMood(board, settings, marks, RULES);
          expect(before.ok).toBe(true);

          let next = board;
          for (const d of draws) {
            const zone = next.zones[d.index % next.zones.length];
            if (zone === undefined) continue;
            const elevation = freshElevation(zone.elevation, d.raw);
            const command = zoneElevationCommand(next, zone.id, elevation);
            if (command === null) throw new Error("zoneElevationCommand gave no command for a new elevation");
            const applied = applyCommand(next, command);
            if (!applied.ok) throw new Error(`elevation command rejected: ${JSON.stringify(applied.errors)}`);
            next = applied.scenario;
          }

          // The marks are passed unchanged, so the report must still be ok and equal to the one before.
          const after = checkMood(next, settings, marks, RULES);
          expect(after.ok).toBe(true);
          if (before.ok && after.ok) expect(after.value).toStrictEqual(before.value);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// Feature: app-moodwalk, Property 14: P-APP2-14 a Zone move is one atomic undoable step that moves its members and changes no judgement (move half)
describe("P-APP2-14 move (free-space)", () => {
  // **Validates: Requirements 18.1, 18.4, 22.1, 22.3**
  it("P-APP2-14 move: accepted, one undo step, only the area and the carried x and z change, and the Mood report is unchanged", () => {
    fc.assert(
      fc.property(
        freeBoardArb.chain((board) =>
          fc.tuple(
            fc.constant(board),
            fc.nat({ max: board.zones.length - 1 }),
            gestureResultArb(board),
            settingsArb,
            marksArb(board.zones),
          ),
        ),
        ([board, index, g, settings, marks]) => {
          const zone = board.zones[index];
          if (zone === undefined) throw new Error("the index is inside the Zones");
          const footprints = appFootprints(board);
          const fp = footprints.find((f) => f.id === zone.id);
          if (fp === undefined || fp.kind !== "rect") throw new Error("every Zone of a free board has a rect footprint");
          const dx = g.center.x - fp.x;
          const dz = g.center.z - fp.z;
          const command = zoneMoveCommand(board, footprints, zone.id, g.center);
          if (command === null) {
            // Every footprint is a rect and every coordinate is finite, so only an unchanged center is refused.
            expect(dx === 0 && dz === 0).toBe(true);
            return;
          }
          const created = createHistory(board, 100);
          expect(created.ok).toBe(true);
          if (!created.ok) return;
          const done = executeCommand(created.history, command);
          expect(done.ok).toBe(true);
          if (!done.ok) return;
          expect(done.history.past.length).toBe(created.history.past.length + 1);
          const expected: Scenario = {
            ...board,
            zones: board.zones.map((z) =>
              z.id === zone.id
                ? { ...z, area: { x: g.center.x, z: g.center.z, width: fp.width, depth: fp.depth } }
                : z,
            ),
            nodes: board.nodes.map((n) =>
              n.zone === zone.id ? { ...n, position: { x: n.position.x + dx, y: n.position.y, z: n.position.z + dz } } : n,
            ),
          };
          expect(jsonEqual(done.history.present, expected)).toBe(true);
          expect(jsonEqual(undo(done.history).present, board)).toBe(true);
          const before = checkMood(board, settings, marks, RULES);
          const after = checkMood(done.history.present, settings, marks, RULES);
          expect(before.ok).toBe(true);
          expect(after.ok).toBe(true);
          if (before.ok && after.ok) expect(after.value).toStrictEqual(before.value);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// Feature: app-moodwalk, Property 17: P-APP2-17 free space changes no judgement (area half)
describe("P-APP2-17 free space changes no judgement (area half)", () => {
  // **Validates: Requirements 17.5, 18.1, 22.1, 22.3**
  it("P-APP2-17 setting, changing, or clearing the area of any Zone leaves the Mood report deeply equal and the marks valid", () => {
    fc.assert(
      fc.property(
        freeBoardArb.chain((board) =>
          fc.tuple(
            fc.constant(board),
            settingsArb,
            marksArb(board.zones),
            fc.array(
              fc.record({ index: fc.nat(), clear: fc.boolean(), g: gestureResultArb(board) }),
              { minLength: 1, maxLength: 4 },
            ),
          ),
        ),
        ([board, settings, marks, draws]) => {
          const before = checkMood(board, settings, marks, RULES);
          expect(before.ok).toBe(true);
          let next = board;
          for (const d of draws) {
            const zone = next.zones[d.index % next.zones.length];
            if (zone === undefined) continue;
            const area = d.clear ? null : d.g.rect;
            const applied = applyCommand(next, { kind: "updateZone", id: zone.id, changes: { area } });
            if (!applied.ok) throw new Error(`area command rejected: ${JSON.stringify(applied.errors)}`);
            next = applied.scenario;
          }
          const after = checkMood(next, settings, marks, RULES);
          expect(after.ok).toBe(true);
          if (before.ok && after.ok) expect(after.value).toStrictEqual(before.value);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// Feature: app-moodwalk, Property 14: P-APP2-14 a Zone move is one atomic undoable step that moves its members and changes no judgement (resize half)
describe("P-APP2-14 resize (free-space)", () => {
  // **Validates: Requirements 18.1, 18.4, 22.1**
  it("P-APP2-14 resize: accepted, only the area changes, one undo step, and a resize that leaves a Node outside is refused", () => {
    fc.assert(
      fc.property(
        freeBoardArb.chain((board) =>
          fc.tuple(fc.constant(board), fc.nat({ max: board.zones.length - 1 }), gestureResultArb(board), settingsArb, marksArb(board.zones)),
        ),
        ([board, index, g, settings, marks]) => {
          const zone = board.zones[index];
          if (zone === undefined) throw new Error("the index is inside the Zones");
          const footprints = appFootprints(board);
          // The confirmed corner: the south-east corner of the gesture rectangle.
          const point = { x: g.rect.x + g.rect.width / 2, z: g.rect.z + g.rect.depth / 2 };
          const command = zoneResizeCommand(board, footprints, zone.id, "se", point, 0.25);
          if (command === null) return;
          const created = createHistory(board, 100);
          expect(created.ok).toBe(true);
          if (!created.ok) return;
          const done = executeCommand(created.history, command);
          expect(done.ok).toBe(true);
          if (!done.ok) return;
          const area = command.kind === "updateZone" ? command.changes.area : null;
          const expected: Scenario = {
            ...board,
            zones: board.zones.map((z) => (z.id === zone.id && area != null ? { ...z, area } : z)),
          };
          expect(jsonEqual(done.history.present, expected)).toBe(true);
          expect(jsonEqual(undo(done.history).present, board)).toBe(true);
          const before = checkMood(board, settings, marks, RULES);
          const after = checkMood(done.history.present, settings, marks, RULES);
          expect(before.ok && after.ok).toBe(true);
          if (before.ok && after.ok) expect(after.value).toStrictEqual(before.value);

          // Rule (b): a Node left outside its Zone refuses the step, and the History is put back with an empty future.
          const refused = checkFreeSpace(done.history.present, appFootprints(done.history.present)).ok === false;
          const judged = judgeZoneStep(created.history, done.history, appFootprints(done.history.present));
          expect(judged.failure !== null).toBe(refused);
          if (refused) {
            expect(judged.history.future).toStrictEqual([]);
            expect(jsonEqual(judged.history.present, board)).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});