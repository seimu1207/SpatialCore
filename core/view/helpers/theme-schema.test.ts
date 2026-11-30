import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { jsonEqual } from "../../model/arbitraries.ts";
import { themeArb, themeShapeMutationArb } from "./arbitraries.ts";
import { NEUTRAL_THEME } from "./neutral-theme.ts";
import { effectStyleFor, edgeStyleFor, loadTheme, nodeShapeFor, nodeStyleFor, type NodeStyle, type Theme } from "./theme-schema.ts";

const withColor = (c: string): unknown => ({ ...NEUTRAL_THEME, background: c });

describe("loadTheme shape field (R-VIEW-25.2, 25.3)", () => {
  it("accepts panel and solid in a Node_Style and in defaultNode", () => {
    const r = loadTheme({
      ...NEUTRAL_THEME,
      defaultNode: { fill: "#ffffff", border: "#5a5a5a", shape: "solid" },
      nodes: { card: { fill: "#ffe0b0", border: "#704000", shape: "panel" } },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.theme.defaultNode.shape).toBe("solid");
    expect(r.theme.nodes.card?.shape).toBe("panel");
  });

  it("reports a bad shape at nodes.<type>.shape", () => {
    const r = loadTheme({ ...NEUTRAL_THEME, nodes: { card: { fill: "#ffe0b0", border: "#704000", shape: "round" } } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.path)).toEqual(["nodes.card.shape"]);
  });

  it("reports a non-string shape at defaultNode.shape", () => {
    const r = loadTheme({ ...NEUTRAL_THEME, defaultNode: { fill: "#ffffff", border: "#5a5a5a", shape: 1 } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.path)).toEqual(["defaultNode.shape"]);
  });

  it("removes unknown fields next to a valid shape", () => {
    const r = loadTheme({
      ...NEUTRAL_THEME,
      nodes: { card: { fill: "#ffe0b0", border: "#704000", shape: "solid", extra: 1 } },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.theme.nodes.card).toStrictEqual({ fill: "#ffe0b0", border: "#704000", shape: "solid" });
  });
});

describe("nodeShapeFor", () => {
  it("returns panel when shape is absent", () => {
    expect(nodeShapeFor({ fill: "#ffffff", border: "#000000" })).toBe("panel");
  });

  it("returns the stored shape when it is present", () => {
    expect(nodeShapeFor({ fill: "#ffffff", border: "#000000", shape: "solid" })).toBe("solid");
    expect(nodeShapeFor({ fill: "#ffffff", border: "#000000", shape: "panel" })).toBe("panel");
  });
});

describe("neutral Theme shape (R-VIEW-25.5)", () => {
  it("has no shape on its Default_Style, so the default shape is panel", () => {
    expect(Object.hasOwn(NEUTRAL_THEME.defaultNode, "shape")).toBe(false);
    expect(nodeShapeFor(NEUTRAL_THEME.defaultNode)).toBe("panel");
  });
});

describe("loadTheme", () => {
  it("19.3 accepts #rrggbb in either case and rejects other colors", () => {
    expect(loadTheme(withColor("#ABCdef")).ok).toBe(true);
    for (const bad of ["#abc", "red", "#1234567"]) {
      const r = loadTheme(withColor(bad));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors[0]?.path).toBe("background");
    }
  });

  it("19.5 reports non-object, missing wall, bad style, bad opacity without throwing", () => {
    expect(loadTheme(42).ok).toBe(false);
    expect(loadTheme(null).ok).toBe(false);
    const noWall: Record<string, unknown> = { ...NEUTRAL_THEME };
    delete noWall.wall;
    const r1 = loadTheme(noWall);
    expect(!r1.ok && r1.errors.some((e) => e.path === "wall")).toBe(true);
    const r2 = loadTheme({ ...NEUTRAL_THEME, effects: { haze: { style: "glow", color: "#000000", opacity: 0.5 } } });
    expect(!r2.ok && r2.errors.some((e) => e.path === "effects.haze.style")).toBe(true);
    const r3 = loadTheme({ ...NEUTRAL_THEME, effects: { haze: { style: "fog", color: "#000000", opacity: -0.1 } } });
    expect(!r3.ok && r3.errors.some((e) => e.path === "effects.haze.opacity")).toBe(true);
  });

  it("19.4 removes unknown fields and keeps __proto__ as an own key", () => {
    const input = JSON.parse(
      '{"background":"#ffffff","floor":"#ffffff","wall":"#ffffff","text":"#ffffff","extra":1,' +
        '"defaultNode":{"fill":"#ffffff","border":"#000000","x":1},' +
        '"defaultEdge":{"color":"#000000","width":1,"dashed":true},' +
        '"nodes":{"__proto__":{"fill":"#111111","border":"#222222","y":2},"constructor":{"fill":"#333333","border":"#444444"}},' +
        '"edges":{},"effects":{}}',
    ) as unknown;
    const r = loadTheme(input);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.theme).not.toHaveProperty("extra");
    expect(Object.hasOwn(r.theme.nodes, "__proto__")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(r.theme.nodes, "__proto__")?.value).toEqual({
      fill: "#111111",
      border: "#222222",
    });
    expect(nodeStyleFor(r.theme, "constructor").fill).toBe("#333333");
  });

  it("19.8 returns defaults for types missing from the maps", () => {
    expect(nodeStyleFor(NEUTRAL_THEME, "constructor")).toBe(NEUTRAL_THEME.defaultNode);
    expect(edgeStyleFor(NEUTRAL_THEME, "toString")).toBe(NEUTRAL_THEME.defaultEdge);
    expect(effectStyleFor(NEUTRAL_THEME, "constructor")).toBeNull();
  });

  it("19.9 NEUTRAL_THEME passes loadTheme and has three empty maps", () => {
    const r = loadTheme(NEUTRAL_THEME);
    expect(r.ok).toBe(true);
    expect(Object.keys(NEUTRAL_THEME.nodes)).toHaveLength(0);
    expect(Object.keys(NEUTRAL_THEME.edges)).toHaveLength(0);
    expect(Object.keys(NEUTRAL_THEME.effects)).toHaveLength(0);
  });

  it("P-VIEW-19 baseline: a Theme without shape loads to the frozen pre-amendment result, neutral Theme included", () => {
    // Input and expected output were copied once from the loader before the amendment. Later tasks do not edit them.
    const input = {
      background: "#f4f4f2",
      floor: "#d9d9d4",
      wall: "#8a8a84",
      text: "#1e1e1e",
      defaultNode: { fill: "#ffffff", border: "#5a5a5a" },
      defaultEdge: { color: "#3c3c3c", width: 0.03, dashed: false },
      nodes: { card: { fill: "#ffe0b0", border: "#704000" } },
      edges: { link: { color: "#000000", width: 0.05, dashed: true } },
      effects: { haze: { style: "fog", color: "#808080", opacity: 0.5 } },
      note: "not part of the schema",
    };
    expect(loadTheme(input)).toStrictEqual({
      ok: true,
      theme: {
        background: "#f4f4f2",
        floor: "#d9d9d4",
        wall: "#8a8a84",
        text: "#1e1e1e",
        defaultNode: { fill: "#ffffff", border: "#5a5a5a" },
        defaultEdge: { color: "#3c3c3c", width: 0.03, dashed: false },
        nodes: { card: { fill: "#ffe0b0", border: "#704000" } },
        edges: { link: { color: "#000000", width: 0.05, dashed: true } },
        effects: { haze: { style: "fog", color: "#808080", opacity: 0.5 } },
      },
    });
    expect(loadTheme(NEUTRAL_THEME)).toStrictEqual({
      ok: true,
      theme: {
        background: "#f4f4f2",
        floor: "#d9d9d4",
        wall: "#8a8a84",
        text: "#1e1e1e",
        defaultNode: { fill: "#ffffff", border: "#5a5a5a" },
        defaultEdge: { color: "#3c3c3c", width: 0.03, dashed: false },
        nodes: {},
        edges: {},
        effects: {},
      },
    });
  });
});

/** The Theme with every `shape` key removed (a valid Theme before the amendment). */
function withoutShape(t: Theme): unknown {
  const strip = (style: NodeStyle): unknown => Object.fromEntries(Object.entries(style).filter(([k]) => k !== "shape"));
  return {
    ...t,
    defaultNode: strip(t.defaultNode),
    nodes: Object.fromEntries(Object.entries(t.nodes).map(([k, style]) => [k, strip(style)])),
  };
}

// Feature: core-view, Property 19: P-VIEW-19 shape and zoneEditing fields are checked, and a shape changes nothing but the drawing (shape half)
describe("P-VIEW-19 shape", () => {
  it("P-VIEW-19 shape", () => {
    // **Validates: Requirements 25.2, 25.3, 30.3, 30.5**
    const shapeValue = fc.oneof(fc.anything(), fc.constantFrom<unknown>("panel", "solid", undefined));

    // The loader never throws, and accepts a shape only when it is absent, "panel", or "solid".
    fc.assert(
      fc.property(fc.anything(), shapeValue, (anything, shape) => {
        expect(() => loadTheme(anything)).not.toThrow();
        const withShape = {
          ...NEUTRAL_THEME,
          defaultNode: { ...NEUTRAL_THEME.defaultNode, shape },
          nodes: { card: { fill: "#ffe0b0", border: "#704000", shape } },
        };
        const r = loadTheme(withShape);
        const valid = shape === undefined || shape === "panel" || shape === "solid";
        expect(r.ok).toBe(valid);
        if (!r.ok) expect(r.errors.map((e) => e.path)).toEqual(["defaultNode.shape", "nodes.card.shape"]);
      }),
      { numRuns: 200 },
    );

    // Each mutation with a bad shape fails at its Field_Path, with the same errors on two calls.
    fc.assert(
      fc.property(themeShapeMutationArb, (m) => {
        const first = loadTheme(m.value);
        expect(first.ok).toBe(false);
        expect(first.ok ? [] : first.errors.map((e) => e.path)).toContain(m.path);
        expect(loadTheme(m.value)).toEqual(first);
      }),
      { numRuns: 200 },
    );

    // A valid Theme without shape loads to itself, the pre-amendment result (frozen literal in the baseline test above).
    // A shape that is present loads as written, and an absent shape reads as "panel".
    fc.assert(
      fc.property(themeArb, (t) => {
        const bare = withoutShape(t);
        const r = loadTheme(bare);
        expect(r.ok).toBe(true);
        if (r.ok) expect(jsonEqual(r.theme, bare)).toBe(true);

        const loaded = loadTheme(t);
        expect(loaded.ok).toBe(true);
        if (!loaded.ok) return;
        expect(nodeShapeFor(loaded.theme.defaultNode)).toBe(t.defaultNode.shape ?? "panel");
        for (const [key, style] of Object.entries(t.nodes)) {
          expect(nodeShapeFor(nodeStyleFor(loaded.theme, key))).toBe(style.shape ?? "panel");
        }
      }),
      { numRuns: 200 },
    );
  });
});
