import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { jsonEqual, scenarioArb } from "../../model/arbitraries.ts";
import type { Scenario } from "../../model/scenario-schema.ts";
import { footprintsArb } from "./arbitraries.ts";
import { effectiveFootprints } from "./effective-footprints.ts";
import type { ZoneFootprint } from "./settings-schema.ts";

/** Zone order, then id in code-unit order, written out by hand. */
function zonesInOrder(s: Scenario) {
  return [...s.zones].sort((a, b) => {
    if (a.order !== b.order) return a.order < b.order ? -1 : 1;
    if (a.id === b.id) return 0;
    return a.id < b.id ? -1 : 1;
  });
}

/** The reference: each Zone in order gives its area as a rect, or else its settings footprint with the same id. */
function reference(s: Scenario, footprints: ZoneFootprint[]): ZoneFootprint[] {
  const out: ZoneFootprint[] = [];
  for (const zone of zonesInOrder(s)) {
    if (zone.area !== undefined) {
      out.push({ kind: "rect", id: zone.id, x: zone.area.x, z: zone.area.z, width: zone.area.width, depth: zone.area.depth });
      continue;
    }
    const match = footprints.find((f) => f.id === zone.id);
    if (match !== undefined) out.push(match);
  }
  return out;
}

const withoutAreas = (s: Scenario): Scenario => ({
  ...s,
  zones: s.zones.map((zone) => {
    const copy = { ...zone };
    delete copy.area;
    return copy;
  }),
});

const scenarioWithFootprintsArb = scenarioArb.chain((s) => fc.tuple(fc.constant(s), footprintsArb(s)));

// Feature: core-view, Property 15: P-VIEW-15 effective footprints
describe("P-VIEW-15 effective footprints", () => {
  it("P-VIEW-15 matches the element-by-element reference for any Scenario and footprints", () => {
    fc.assert(
      fc.property(scenarioWithFootprintsArb, ([s, footprints]) => {
        expect(effectiveFootprints(s, { zoneFootprints: footprints })).toStrictEqual(reference(s, footprints));
      }),
      { numRuns: 100 },
    );
  });

  it("P-VIEW-15 with every area removed, gives the settings footprints that name a Zone, in Zone order", () => {
    fc.assert(
      fc.property(scenarioWithFootprintsArb, ([s, footprints]) => {
        const plain = withoutAreas(s);
        const expected = zonesInOrder(plain)
          .map((zone) => footprints.find((f) => f.id === zone.id))
          .filter((f): f is ZoneFootprint => f !== undefined);
        expect(effectiveFootprints(plain, { zoneFootprints: footprints })).toStrictEqual(expected);
      }),
      { numRuns: 100 },
    );
  });

  it("P-VIEW-15 an area wins over a settings footprint with the same id", () => {
    fc.assert(
      fc.property(scenarioWithFootprintsArb, ([s, footprints]) => {
        const result = effectiveFootprints(s, { zoneFootprints: footprints });
        for (const zone of s.zones) {
          if (zone.area === undefined) continue;
          const entry = result.find((f) => f.id === zone.id);
          expect(entry).toStrictEqual({
            kind: "rect",
            id: zone.id,
            x: zone.area.x,
            z: zone.area.z,
            width: zone.area.width,
            depth: zone.area.depth,
          });
        }
      }),
      { numRuns: 100 },
    );
  });

  it("P-VIEW-15 does not change its inputs", () => {
    fc.assert(
      fc.property(scenarioWithFootprintsArb, ([s, footprints]) => {
        const before = { s: structuredClone(s), footprints: structuredClone(footprints) };
        effectiveFootprints(s, { zoneFootprints: footprints });
        expect(jsonEqual(s, before.s)).toBe(true);
        expect(jsonEqual(footprints, before.footprints)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
