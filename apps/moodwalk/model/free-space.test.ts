/**
 * Example tests for `restoreHistory` (design.md FM10, R-APP2-18.3) and `parseElevation` (FM11,
 * R-APP2-19.2, S-APP2-10). Runs in Node; no DOM, no three.js.
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { jsonEqual } from "../../../core/model/arbitraries.ts";
import { badFreeBoardArb, freeBoardArb } from "./arbitraries.ts";
import { placeNewZone, removeZoneCheck } from "./commands.ts";
import { appFootprints, LAYOUT } from "./layout.ts";
import { executeCommand, createHistory } from "../../../core/model/history.ts";
import type { Node, Scenario } from "../../../core/model/scenario-schema.ts";
import type { ZoneFootprint } from "../../../core/view/helpers/settings-schema.ts";
import { loadBoardData } from "./board-data.ts";
import { BUNDLED } from "./bundled.ts";
import {
  checkFreeSpace,
  isFreeLayout,
  judgeZoneStep,
  parseElevation,
  PLAN_EPSILON,
  planOverlap,
  restoreHistory,
  type Rect,
  zoneChange,
} from "./free-space.ts";

describe("restoreHistory", () => {
  it("returns the earlier History with an empty future and leaves the argument unchanged", () => {
    const loaded = loadBoardData(BUNDLED);
    if (!loaded.ok) throw new Error("bundled data invalid");
    const created = createHistory(loaded.data.scenario);
    if (!created.ok) throw new Error("history invalid");
    const previous = { ...created.history, future: [created.history.present] };

    const restored = restoreHistory(previous);

    expect(restored).toStrictEqual({ ...previous, future: [] });
    expect(restored.present).toBe(previous.present);
    expect(previous.future).toHaveLength(1);
  });
});

describe("parseElevation", () => {
  it.each([
    ["0", 0],
    ["1.5", 1.5],
    ["-2", -2],
    [" 3 ", 3],
    [".5", 0.5],
    ["1e2", 100],
  ])("accepts %j as the Finite_Number %d", (text, value) => {
    const result = parseElevation(text);
    expect(result).toStrictEqual({ ok: true, value });
    if (result.ok) expect(Number.isFinite(result.value)).toBe(true);
  });

  it.each(["", "NaN", "Infinity", "0x10", "1,5", "1e999"])("refuses %j", (text) => {
    expect(parseElevation(text)).toStrictEqual({ ok: false });
  });

  it("never throws on a value that is not a string", () => {
    const untrusted: unknown = 5;
    expect(() => parseElevation(untrusted as string)).not.toThrow();
    expect(parseElevation(untrusted as string)).toStrictEqual({ ok: false });
  });
});

// ---------------------------------------------------------------------------
// Free-space judgement (R-APP2-18.2, 18.3; FM5, FM6, FM13, FM14)

const rect = (x: number, z: number, width: number, depth: number): Rect => ({ x, z, width, depth });

/** Two intervals overlap when the larger lower end is below the smaller upper end (open intervals, no tolerance). */
const openIntervalsOverlap = (lo1: number, hi1: number, lo2: number, hi2: number): boolean =>
  Math.max(lo1, lo2) < Math.min(hi1, hi2);

function referenceOverlap(a: Rect, b: Rect): boolean {
  return (
    openIntervalsOverlap(a.x - a.width / 2, a.x + a.width / 2, b.x - b.width / 2, b.x + b.width / 2) &&
    openIntervalsOverlap(a.z - a.depth / 2, a.z + a.depth / 2, b.z - b.depth / 2, b.z + b.depth / 2)
  );
}

/** Values on the 0.25 grid, so every edge and every overlap is exact in binary floating point. */
const gridArb = fc.integer({ min: -40, max: 40 }).map((i) => i * 0.25);
const sizeArb = fc.integer({ min: 1, max: 40 }).map((i) => i * 0.25);
const rectArb: fc.Arbitrary<Rect> = fc.record({ x: gridArb, z: gridArb, width: sizeArb, depth: sizeArb });

// Feature: app-moodwalk amendment 2026-11-27, Property 16: P-APP2-16 overlap, containment, and rejection are exact (overlap part)
describe("P-APP2-16 overlap", () => {
  it("P-APP2-16 overlap is symmetric and equal to the reference on the open intervals", () => {
    fc.assert(
      fc.property(rectArb, rectArb, (a, b) => {
        expect(planOverlap(a, b)).toBe(planOverlap(b, a));
        expect(planOverlap(a, b)).toBe(referenceOverlap(a, b));
      }),
      { numRuns: 100 },
    );
  });

  it("P-APP2-16 overlap is false for rectangles that touch along an edge or at a corner", () => {
    expect(planOverlap(rect(0, 0, 2, 2), rect(2, 0, 2, 2))).toBe(false);
    expect(planOverlap(rect(0, 0, 2, 2), rect(0, 2, 2, 2))).toBe(false);
    expect(planOverlap(rect(0, 0, 2, 2), rect(2, 2, 2, 2))).toBe(false);
  });

  it("P-APP2-16 overlap uses PLAN_EPSILON: 1e-12 is not an overlap, 1e-6 is", () => {
    expect(PLAN_EPSILON).toBe(1e-9);
    const a = rect(0, 0, 2, 2);
    expect(planOverlap(a, rect(2 - 1e-12, 0, 2, 2))).toBe(false);
    expect(planOverlap(a, rect(2 - 1e-6, 0, 2, 2))).toBe(true);
  });
});

const areaZone = (id: string, order: number, x: number, z: number, width: number, depth: number) => ({
  id,
  label: { en: id.toUpperCase() },
  order,
  elevation: 0,
  enclosed: false,
  area: { x, z, width, depth },
});

const imageNode = (id: string, zone: string, x: number, z: number): Node => ({
  id,
  type: "image",
  position: { x, y: 1, z },
  rotation: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
  front: { image: "fictional.png" },
  zone,
  metadata: {},
  attributes: {},
});

const freeScenario = (zones: Scenario["zones"], nodes: Node[] = []): Scenario => ({
  schemaVersion: 1,
  id: "free",
  title: { en: "Free" },
  nodes,
  edges: [],
  zones,
});

const fpOf = (zones: Scenario["zones"]): ZoneFootprint[] =>
  zones.flatMap((z) =>
    z.area === undefined ? [] : [{ kind: "rect" as const, id: z.id, ...z.area }],
  );

describe("checkFreeSpace", () => {
  it("reports the first overlapping pair in ascending order", () => {
    const zones = [areaZone("a", 0, 0, 0, 4, 4), areaZone("b", 1, 2, 0, 4, 4), areaZone("c", 2, 20, 0, 2, 2)];
    const s = freeScenario(zones);
    expect(checkFreeSpace(s, fpOf(zones))).toStrictEqual({
      ok: false,
      failure: { reason: "overlap", zone: "a", other: "b" },
    });
  });

  it("reports the first Node in nodes order whose center is outside its Zone", () => {
    const zones = [areaZone("a", 0, 0, 0, 4, 4)];
    // n2 sits on the boundary (x = 2 is the edge of a width-4 Zone), so it is still inside.
    const nodes = [imageNode("n1", "a", 1, 1), imageNode("n2", "a", 2, 0), imageNode("n3", "a", 9, 9)];
    expect(checkFreeSpace(freeScenario(zones, nodes), fpOf(zones))).toStrictEqual({
      ok: false,
      failure: { reason: "outside", node: "n3", zone: "a" },
    });
  });

  it("accepts a boundary center (inside is inclusive) and a Zone far from the others", () => {
    const zones = [areaZone("a", 0, 0, 0, 4, 4), areaZone("b", 1, 50, 0, 1, 1)];
    const nodes = [imageNode("n1", "a", 2, -2)];
    expect(checkFreeSpace(freeScenario(zones, nodes), fpOf(zones))).toStrictEqual({ ok: true });
  });

  it("refuses a Node whose Zone has no footprint", () => {
    const zones = [areaZone("a", 0, 0, 0, 4, 4)];
    const nodes = [imageNode("n1", "missing", 0, 0)];
    expect(checkFreeSpace(freeScenario(zones, nodes), fpOf(zones))).toStrictEqual({
      ok: false,
      failure: { reason: "outside", node: "n1", zone: "missing" },
    });
  });
});

describe("judgeZoneStep", () => {
  it("restores the earlier present with an empty future on a defect step, and returns next itself on a good one", () => {
    const before = freeScenario([areaZone("a", 0, 0, 0, 4, 4), areaZone("b", 1, 20, 0, 4, 4)]);
    const created = createHistory(before);
    if (!created.ok) throw new Error("fixture invalid");
    const earlier = created.history;

    const bad = executeCommand(earlier, {
      kind: "updateZone",
      id: "b",
      changes: { area: { x: 2, z: 0, width: 4, depth: 4 } },
    });
    if (!bad.ok) throw new Error("the command is valid");
    const judgedBad = judgeZoneStep(earlier, bad.history, fpOf(bad.history.present.zones));
    expect(judgedBad.failure).toStrictEqual({ reason: "overlap", zone: "a", other: "b" });
    expect(judgedBad.history.present).toStrictEqual(earlier.present);
    expect(judgedBad.history.future).toStrictEqual([]);

    const good = executeCommand(earlier, {
      kind: "updateZone",
      id: "b",
      changes: { area: { x: 10, z: 0, width: 4, depth: 4 } },
    });
    if (!good.ok) throw new Error("the command is valid");
    const judgedGood = judgeZoneStep(earlier, good.history, fpOf(good.history.present.zones));
    expect(judgedGood.failure).toBeNull();
    expect(judgedGood.history).toBe(good.history);
  });
});

describe("zoneChange and isFreeLayout", () => {
  const base = freeScenario([areaZone("a", 0, 0, 0, 4, 4), { id: "b", label: { en: "B" }, order: 1, elevation: 0, enclosed: false }]);

  it("classifies a Zone step as area, elevation, or null", () => {
    const moved = freeScenario([{ ...base.zones[0], area: { x: 1, z: 0, width: 4, depth: 4 } }, base.zones[1]] as Scenario["zones"]);
    const raised = freeScenario([base.zones[0], { ...base.zones[1], elevation: 2 }] as Scenario["zones"]);
    expect(zoneChange(base, moved)).toBe("area");
    expect(zoneChange(base, raised)).toBe("elevation");
    expect(zoneChange(base, base)).toBeNull();
  });

  it("gives null when the Zone ids or orders differ", () => {
    const reordered = freeScenario([base.zones[0], { ...base.zones[1], order: 5 }] as Scenario["zones"]);
    expect(zoneChange(base, reordered)).toBeNull();
  });

  it("isFreeLayout is true when one Zone has an area", () => {
    expect(isFreeLayout(base)).toBe(true);
    expect(isFreeLayout(freeScenario([base.zones[1]] as Scenario["zones"]))).toBe(false);
  });
});

// Feature: app-moodwalk amendment 2026-11-27, Property 16: P-APP2-16 overlap, containment, and rejection are exact (placement part)
describe("P-APP2-16 placement", () => {
  const placementArb = fc.integer({ min: 0, max: 5 }).chain((n) =>
    fc.tuple(
      fc.tuple(...Array.from({ length: n }, () => fc.option(rectArb, { nil: undefined }))),
      fc.array(rectArb, { maxLength: 3 }),
    ).map(([areas, extras]): { s: Scenario; footprints: ZoneFootprint[] } => {
      const zones = areas.map((area, i) => ({
        id: `z${i}`,
        label: { en: `Z${i}` },
        order: i,
        elevation: 0,
        enclosed: false,
        ...(area === undefined ? {} : { area: { x: area.x, z: area.z, width: area.width, depth: area.depth } }),
      }));
      const s = freeScenario(zones);
      const footprints = [
        ...appFootprints(s),
        ...extras.map((r, j): ZoneFootprint => ({ kind: "rect", id: `extra-${j}`, ...r })),
      ];
      return { s, footprints };
    }),
  );

  it("P-APP2-16 placement: the new Zone overlaps no footprint, and the result does not depend on the Zone list order", () => {
    fc.assert(
      fc.property(placementArb, ({ s, footprints }) => {
        const zone = placeNewZone(s, footprints);
        const withNew = freeScenario([...s.zones, zone]);
        const placed = appFootprints(withNew).find((f) => f.id === zone.id);
        expect(placed?.kind).toBe("rect");
        if (placed?.kind !== "rect") return;
        for (const fp of footprints) {
          if (fp.kind === "rect") expect(planOverlap(placed, fp)).toBe(false);
        }
        expect(placeNewZone({ ...s, zones: [...s.zones].reverse() }, footprints)).toStrictEqual(zone);
      }),
      { numRuns: 100 },
    );
  });

  it("P-APP2-16 placement: on a free Default_Layout slot the Zone has no area", () => {
    const s = freeScenario([{ id: "a", label: { en: "A" }, order: 0, elevation: 0, enclosed: false }]);
    const zone = placeNewZone(s, appFootprints(s));
    expect(zone).toMatchObject({ id: "zone-1", order: 1, elevation: 0, enclosed: false });
    expect(zone).not.toHaveProperty("area");
  });

  it("P-APP2-16 placement: a Zone placed on a Free_Layout gets an area even on the default slot", () => {
    const s = freeScenario([areaZone("a", 0, 0, 0, 4, 4)]);
    const zone = placeNewZone(s, appFootprints(s));
    expect(zone.area).toStrictEqual({ x: 0, z: LAYOUT.pitch, width: LAYOUT.width, depth: LAYOUT.depth });
  });

  it("P-APP2-16 placement: a blocked default slot moves the Zone to the next free candidate with an area", () => {
    const s = freeScenario([]);
    const blocker: ZoneFootprint = { kind: "rect", id: "extra", x: 0, z: 0, width: 4, depth: 9 };
    const zone = placeNewZone(s, [blocker]);
    expect(zone.area).toStrictEqual({ x: 0, z: 10, width: LAYOUT.width, depth: LAYOUT.depth });
  });
});

// Feature: app-moodwalk amendment 2026-11-27, Property 16: P-APP2-16 overlap, containment, and rejection are exact (rejection part)
describe("P-APP2-16 rejection on generated boards", () => {
  it("P-APP2-16 rejection: a freeBoardArb Board passes the check and a badFreeBoardArb Board fails it", () => {
    fc.assert(
      fc.property(freeBoardArb, badFreeBoardArb, (good, bad) => {
        expect(checkFreeSpace(good, appFootprints(good))).toStrictEqual({ ok: true });
        expect(checkFreeSpace(bad, appFootprints(bad)).ok).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it("P-APP2-16 rejection: judgeZoneStep on a defect Board restores the earlier present and empties the future", () => {
    fc.assert(
      fc.property(freeBoardArb, badFreeBoardArb, (good, bad) => {
        const earlier = createHistory(good);
        const next = createHistory(bad);
        expect(earlier.ok && next.ok).toBe(true);
        if (!earlier.ok || !next.ok) return;
        const previous = { ...earlier.history, future: [earlier.history.present] };
        const judged = judgeZoneStep(previous, next.history, appFootprints(bad));
        expect(judged.failure).not.toBeNull();
        expect(jsonEqual(judged.history.present, previous.present)).toBe(true);
        expect(judged.history.future).toStrictEqual([]);
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: app-moodwalk amendment 2026-11-27, Property 16: P-APP2-16 overlap, containment, and rejection are exact (removal part)
describe("P-APP2-16 removal", () => {
  it("P-APP2-16 removal: with freeSpace the removal is accepted exactly when the reference is ok, and the rest is as before", () => {
    fc.assert(
      fc.property(
        freeBoardArb.chain((board) =>
          fc.tuple(fc.constant(board), fc.nat({ max: board.zones.length - 1 })),
        ),
        ([raw, index]) => {
          const victim = raw.zones[index];
          if (victim === undefined) throw new Error("the index is inside the Zones");
          // The victim is empty: remove every Node it holds, so only the Zone itself is removed.
          const board: Scenario = { ...raw, nodes: raw.nodes.filter((n) => n.zone !== victim.id) };
          const snapshot = structuredClone(board);
          const result = removeZoneCheck(board, victim.id, { freeSpace: true });
          expect(jsonEqual(board, snapshot)).toBe(true);
          if (board.zones.length <= 2) {
            expect(result).toStrictEqual({ ok: false, reason: "too-few-zones" });
            return;
          }
          const after: Scenario = { ...board, zones: board.zones.filter((z) => z.id !== victim.id) };
          const reference = checkFreeSpace(after, appFootprints(after));
          if (!reference.ok) {
            expect(result).toStrictEqual({ ok: false, reason: "free-space", failure: reference.failure });
            return;
          }
          expect(result.ok).toBe(true);
          if (!result.ok || !("command" in result)) return;
          const created = createHistory(board);
          expect(created.ok).toBe(true);
          if (!created.ok) return;
          const done = executeCommand(created.history, result.command);
          expect(done.ok).toBe(true);
          if (!done.ok) return;
          expect(checkFreeSpace(done.history.present, appFootprints(done.history.present))).toStrictEqual({ ok: true });
        },
      ),
      { numRuns: 100 },
    );
  });

  it("P-APP2-16 removal: with freeSpace false the result equals the approved removeZoneCheck", () => {
    fc.assert(
      fc.property(freeBoardArb, fc.nat(), (board, k) => {
        const zone = board.zones[k % board.zones.length];
        if (zone === undefined) throw new Error("the Board has a Zone");
        expect(removeZoneCheck(board, zone.id, { freeSpace: false })).toStrictEqual(removeZoneCheck(board, zone.id));
      }),
      { numRuns: 100 },
    );
  });
});