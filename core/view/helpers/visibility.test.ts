import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { identifierArb, scenarioArb } from "../../model/arbitraries.ts";
import type { Scenario } from "../../model/scenario-schema.ts";
import { filterArb, themeArb } from "./arbitraries.ts";
import type { VisibilityFilter } from "./settings-schema.ts";
import { nodeShapeFor, nodeStyleFor } from "./theme-schema.ts";
import { computeVisibleSet } from "./visibility.ts";

type VisibleSetResult = ReturnType<typeof computeVisibleSet>;

/** Reference model written straight from R-VIEW-07.2 to 07.5. */
function reference(s: Scenario, f: VisibilityFilter): VisibleSetResult {
  const includeUnzoned = f.includeUnzoned ?? f.zones === undefined;
  const nodeOk = (n: Scenario["nodes"][number]): boolean => {
    const zoneOk = n.zone === undefined ? includeUnzoned : f.zones === undefined || f.zones.includes(n.zone);
    return zoneOk && (f.nodeTypes === undefined || f.nodeTypes.includes(n.type));
  };
  const nodes = s.nodes.filter(nodeOk).map((n) => n.id);
  const edges = s.edges
    .filter((e) => {
      if (f.edgeTypes !== undefined && !f.edgeTypes.includes(e.type)) return false;
      const a = nodes.includes(e.from);
      const b = nodes.includes(e.to);
      return f.edgeRule === "bothEnds" ? a && b : a || b;
    })
    .map((e) => e.id);
  const zones = s.zones.filter((z) => f.zones === undefined || f.zones.includes(z.id)).map((z) => z.id);
  return { nodes, edges, zones };
}

const scenarioAndFilterArb = scenarioArb.chain((s) => filterArb(s).map((f) => ({ s, f })));
const LISTS = ["zones", "nodeTypes", "edgeTypes"] as const;

function subsetOf(a: readonly string[], b: readonly string[]): boolean {
  return a.every((x) => b.includes(x));
}

// Feature: core-view, Property 3: P-VIEW-3 visibility rules
describe("P-VIEW-3 visibility rules", () => {
  // **Validates: Requirements 6.8, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7**
  it("matches the reference model, uses only Scenario ids once each, in list order", () => {
    fc.assert(
      fc.property(scenarioAndFilterArb, ({ s, f }) => {
        const v = computeVisibleSet(s, f);
        expect(v).toEqual(reference(s, f));
        for (const [got, all] of [
          [v.nodes, s.nodes.map((n) => n.id)],
          [v.edges, s.edges.map((e) => e.id)],
          [v.zones, s.zones.map((z) => z.id)],
        ] as const) {
          expect(new Set(got).size).toBe(got.length);
          expect(got).toEqual(all.filter((id) => got.includes(id)));
        }
      }),
      { numRuns: 200 },
    );
  });

  it("bothEnds is a subset of anyEnd; nodes and zones do not depend on edgeRule", () => {
    fc.assert(
      fc.property(scenarioAndFilterArb, ({ s, f }) => {
        const both = computeVisibleSet(s, { ...f, edgeRule: "bothEnds" });
        const any = computeVisibleSet(s, { ...f, edgeRule: "anyEnd" });
        expect(subsetOf(both.edges, any.edges)).toBe(true);
        expect(both.nodes).toEqual(any.nodes);
        expect(both.zones).toEqual(any.zones);
      }),
      { numRuns: 200 },
    );
  });

  it("removing a list entry never adds an element", () => {
    fc.assert(
      fc.property(scenarioAndFilterArb, fc.constantFrom(...LISTS), fc.nat(), ({ s, f }, key, pick) => {
        const list = f[key];
        fc.pre(list !== undefined && list.length > 0);
        const i = pick % list.length;
        const smaller = { ...f, [key]: list.filter((_, j) => j !== i) };
        const a = computeVisibleSet(s, smaller);
        const b = computeVisibleSet(s, f);
        expect(subsetOf(a.nodes, b.nodes)).toBe(true);
        expect(subsetOf(a.edges, b.edges)).toBe(true);
        expect(subsetOf(a.zones, b.zones)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it("names that no element has change nothing", () => {
    fc.assert(
      fc.property(scenarioAndFilterArb, fc.array(identifierArb, { maxLength: 3 }), ({ s, f }, extra) => {
        const known = new Set([
          ...s.zones.map((z) => z.id),
          ...s.nodes.map((n) => n.type),
          ...s.edges.map((e) => e.type),
        ]);
        const fresh = extra.filter((x) => !known.has(x));
        const widened: VisibilityFilter = { ...f };
        for (const key of LISTS) {
          const list = f[key];
          if (list !== undefined) widened[key] = [...list, ...fresh];
        }
        expect(computeVisibleSet(s, widened)).toEqual(computeVisibleSet(s, f));
      }),
      { numRuns: 200 },
    );
  });

  it("ignores order, elevation, enclosed, label, geometry, Faces, Metadata, and Numeric_Attributes", () => {
    fc.assert(
      fc.property(scenarioAndFilterArb, fc.double({ noNaN: true }), fc.boolean(), ({ s, f }, num, flag) => {
        const changed = {
          ...s,
          zones: s.zones.map((z) => ({
            ...z,
            order: num,
            elevation: num,
            enclosed: flag,
            label: { en: "changed", ja: "changed" },
          })),
          nodes: s.nodes.map((n) => ({
            ...n,
            position: { x: num, y: num, z: num },
            rotation: { x: num, y: num, z: num },
            scale: { x: num, y: num, z: num },
            front: { text: { en: "changed" } },
            back: { text: { en: "changed" } },
            metadata: { changed: flag },
            attributes: { changed: num },
          })),
        } as unknown as Scenario;
        expect(computeVisibleSet(changed, f)).toEqual(computeVisibleSet(s, f));
      }),
      { numRuns: 200 },
    );
  });
});

// Feature: core-view, Property 19: P-VIEW-19 shape and zoneEditing fields are checked, and a shape changes nothing but the drawing (shape half)
describe("P-VIEW-19 shape", () => {
  it("P-VIEW-19 shape", () => {
    // **Validates: Requirements 25.2, 25.3, 30.3, 30.5**
    // The shape is a drawing choice made from the Theme. Visibility reads no shape, so any shape
    // assignment that a Theme induces, and the all-solid and all-panel assignments, leave the set unchanged.
    fc.assert(
      fc.property(scenarioAndFilterArb, themeArb, ({ s, f }, theme) => {
        const before = computeVisibleSet(s, f);
        const induced = {
          ...s,
          nodes: s.nodes.map((n) => ({ ...n, shape: nodeShapeFor(nodeStyleFor(theme, n.type)) })),
        } as unknown as Scenario;
        const allSolid = { ...s, nodes: s.nodes.map((n) => ({ ...n, shape: "solid" })) } as unknown as Scenario;
        const allPanel = { ...s, nodes: s.nodes.map((n) => ({ ...n, shape: "panel" })) } as unknown as Scenario;
        expect(computeVisibleSet(induced, f)).toEqual(before);
        expect(computeVisibleSet(allSolid, f)).toEqual(before);
        expect(computeVisibleSet(allPanel, f)).toEqual(before);
      }),
      { numRuns: 200 },
    );
  });
});

const t = (en: string) => ({ en, ja: en });
const face = { text: t("x") };

const scenario = {
  nodes: [
    { id: "n1", type: "card", zone: "area-a", front: face },
    { id: "n2", type: "note", zone: "area-b", front: face },
    { id: "n3", type: "card", front: face },
  ],
  edges: [
    { id: "e1", from: "n1", to: "n2", type: "link" },
    { id: "e2", from: "n1", to: "n3", type: "link" },
  ],
  zones: [
    { id: "area-a", label: t("A"), order: 0 },
    { id: "area-b", label: t("B"), order: 1 },
  ],
} as unknown as Scenario;

describe("computeVisibleSet", () => {
  it("an empty zones list shows no Node and no Zone", () => {
    const v = computeVisibleSet(scenario, { zones: [], edgeRule: "anyEnd" });
    expect(v).toEqual({ nodes: [], edges: [], zones: [] });
  });

  it("an unzoned Node follows includeUnzoned", () => {
    const base = { zones: ["area-a"], edgeRule: "bothEnds" as const };
    expect(computeVisibleSet(scenario, base).nodes).toEqual(["n1"]);
    expect(computeVisibleSet(scenario, { ...base, includeUnzoned: true }).nodes).toEqual([
      "n1",
      "n3",
    ]);
    expect(computeVisibleSet(scenario, { edgeRule: "bothEnds" }).nodes).toEqual(["n1", "n2", "n3"]);
  });

  it("an Edge to a hidden Node depends on edgeRule", () => {
    const f = { zones: ["area-a"] };
    expect(computeVisibleSet(scenario, { ...f, edgeRule: "bothEnds" }).edges).toEqual([]);
    expect(computeVisibleSet(scenario, { ...f, edgeRule: "anyEnd" }).edges).toEqual(["e1", "e2"]);
  });

  it("a missing Zone id in zones is not an error", () => {
    const a = computeVisibleSet(scenario, { zones: ["area-a", "nope"], edgeRule: "anyEnd" });
    const b = computeVisibleSet(scenario, { zones: ["area-a"], edgeRule: "anyEnd" });
    expect(a).toEqual(b);
  });

  it("a change of elevation in any one Zone leaves the Visible_Set unchanged (29.8)", () => {
    const flat = {
      ...scenario,
      zones: scenario.zones.map((z) => ({ ...z, elevation: 0, enclosed: true })),
    };
    const filters = [
      { edgeRule: "anyEnd" as const },
      { zones: ["area-a"], edgeRule: "bothEnds" as const },
      { zones: [], edgeRule: "anyEnd" as const },
    ];
    for (const f of filters) {
      const before = computeVisibleSet(flat, f);
      for (const z of flat.zones) {
        const raised = {
          ...flat,
          zones: flat.zones.map((o) => (o.id === z.id ? { ...o, elevation: 3 } : o)),
        };
        expect(computeVisibleSet(raised, f)).toEqual(before);
      }
    }
  });

  it("returns an empty set for a non-Scenario value", () => {
    const v = computeVisibleSet(null as unknown as Scenario, { edgeRule: "anyEnd" });
    expect(v).toEqual({ nodes: [], edges: [], zones: [] });
  });
});

// Feature: core-view, Property 3: P-VIEW-3 visibility rules (Zone area extension)
describe("P-VIEW-3 visibility ignores the Zone area", () => {
  // **Validates: Requirements 20.8, 26.9 (R-VIEW-06.8 extended)**
  it("P-VIEW-3 changing only the area of any Zone leaves the Visible_Set unchanged", () => {
    fc.assert(
      fc.property(
        scenarioArb.chain((s) =>
          fc.tuple(fc.constant(s), filterArb(s), fc.nat({ max: Math.max(s.zones.length - 1, 0) }), fc.double({ min: -50, max: 50, noNaN: true })),
        ),
        ([s, filter, index, shift]) => {
          const zone = s.zones[index];
          if (zone === undefined) return;
          const withArea = {
            ...s,
            zones: s.zones.map((z) =>
              z.id === zone.id ? { ...z, area: { x: shift, z: shift, width: 2, depth: 3 } } : z,
            ),
          };
          expect(computeVisibleSet(withArea, filter)).toStrictEqual(computeVisibleSet(s, filter));
        },
      ),
      { numRuns: 100 },
    );
  });
});