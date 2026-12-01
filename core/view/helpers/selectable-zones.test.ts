import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { footprintsArb } from "./arbitraries.ts";
import { scenarioArb } from "../../model/arbitraries.ts";
import { selectableZoneIds } from "./selectable-zones.ts";
import type { ZoneFootprint } from "./settings-schema.ts";

const rectFp = (id: string): ZoneFootprint => ({ kind: "rect", id, x: 0, z: 0, width: 2, depth: 2 });
const ringFp = (id: string): ZoneFootprint => ({ kind: "ring", id, x: 0, z: 0, innerRadius: 1, outerRadius: 3 });

describe("selectableZoneIds", () => {
  it("keeps rect footprints only, in the order of the visible ids", () => {
    const footprints = [rectFp("b"), ringFp("c"), rectFp("a")];
    expect(selectableZoneIds(["a", "c", "b"], footprints)).toStrictEqual(["a", "b"]);
  });

  it("never selects a ring, and drops an id with no footprint", () => {
    expect(selectableZoneIds(["c", "missing"], [ringFp("c")])).toStrictEqual([]);
  });

  it("returns only visible ids", () => {
    expect(selectableZoneIds([], [rectFp("a")])).toStrictEqual([]);
  });

  it("selectable ids are a subsequence of the visible ids, with rect footprints only", () => {
    fc.assert(
      fc.property(
        scenarioArb.chain((s) =>
          fc.tuple(fc.constant(s.zones.map((z) => z.id)), footprintsArb(s)),
        ),
        ([visible, footprints]) => {
          const result = selectableZoneIds(visible, footprints);
          let cursor = 0;
          for (const id of result) {
            const at = visible.indexOf(id, cursor);
            expect(at).toBeGreaterThanOrEqual(cursor);
            cursor = at + 1;
            const fp = footprints.find((f) => f.id === id);
            expect(fp?.kind).toBe("rect");
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
