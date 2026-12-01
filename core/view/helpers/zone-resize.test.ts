import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { jsonEqual, scenarioArb } from "../../model/arbitraries.ts";
import { applyCommand, type EditCommand } from "../../model/commands.ts";
import { createHistory, executeCommand, undo } from "../../model/history.ts";
import { boundedArb, footprintsArb } from "./arbitraries.ts";
import { effectiveFootprints } from "./effective-footprints.ts";
import { zoneResizeCommand } from "./zone-resize.ts";
import { type Corner, cornerPoint, oppositeCorner, rectOf, resizedRect } from "./zone-rect.ts";

const CORNERS: Corner[] = ["nw", "ne", "sw", "se"];
const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * (1 + Math.abs(b));

const caseArb = scenarioArb.chain((s) =>
  fc.tuple(
    fc.constant(s),
    footprintsArb(s),
    fc.nat(),
    fc.constantFrom(...CORNERS),
    fc.record({ x: boundedArb, z: boundedArb }),
    fc.double({ min: 0.01, max: 5, noNaN: true }),
  ),
);

// Feature: core-view, Property 16: P-VIEW-16 resize
describe("P-VIEW-16 resize: zoneResizeCommand", () => {
  // **Validates: Requirements 28.1, 28.3, 28.4, 28.7, 28.8**
  it("is accepted, keeps the opposite corner, is at least the minimum size, changes no Node, and undoes in one step", () => {
    fc.assert(
      fc.property(caseArb, ([s, fps, pick, corner, point, minSize]) => {
        const footprints = effectiveFootprints(s, { zoneFootprints: fps });
        // Sums of values near the largest double overflow to infinity, which no Zone size reaches. Such
        // footprints are outside the property, so the check stays on practical sizes.
        const practical = footprints.every((f) => {
          const r = rectOf(f);
          return r === null || [r.x, r.z].every((v) => Math.abs(v) <= 1e6) && [r.width, r.depth].every((v) => v >= 1e-6 && v <= 1e6);
        });
        if (!practical) return;
        const rects = footprints.flatMap((f) => (rectOf(f) === null ? [] : [f]));
        if (rects.length === 0) {
          expect(zoneResizeCommand(s, footprints, "missing", corner, point, minSize)).toBeNull();
          return;
        }
        const target = rects[pick % rects.length];
        const rect = target === undefined ? null : rectOf(target);
        if (target === undefined || rect === null) throw new Error("a rect footprint");
        const next = resizedRect(rect, corner, point, minSize);
        const command: EditCommand | null = zoneResizeCommand(s, footprints, target.id, corner, point, minSize);
        const unchanged = next.x === rect.x && next.z === rect.z && next.width === rect.width && next.depth === rect.depth;
        if (unchanged) {
          expect(command).toBeNull();
          return;
        }
        if (command === null) throw new Error("a changed rectangle gives a command");

        const created = createHistory(s);
        expect(created.ok).toBe(true);
        if (!created.ok) return;
        const done = executeCommand(created.history, command);
        expect(done.ok).toBe(true);
        if (!done.ok) return;

        const after = done.history.present.zones.find((z) => z.id === target.id)?.area;
        expect(after).toBeDefined();
        if (after === undefined) return;
        expect(near(after.x, next.x) && near(after.z, next.z)).toBe(true);
        expect(after.width).toBeGreaterThanOrEqual(minSize);
        expect(after.depth).toBeGreaterThanOrEqual(minSize);
        // The opposite corner stays where it was (R-VIEW-28.1).
        const fixed = cornerPoint(rect, oppositeCorner(corner));
        const kept = cornerPoint({ x: after.x, z: after.z, width: after.width, depth: after.depth }, oppositeCorner(corner));
        expect(near(kept.x, fixed.x) && near(kept.z, fixed.z)).toBe(true);
        // No Node changes; one undo returns the input.
        expect(jsonEqual(done.history.present.nodes, s.nodes)).toBe(true);
        expect(jsonEqual(undo(done.history).present, s)).toBe(true);
        expect(applyCommand(s, command).ok).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});