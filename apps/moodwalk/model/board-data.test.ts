import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyCommand } from "../../../core/model/commands.ts";
import { jsonEqual } from "../../../core/model/arbitraries.ts";
import { loadScenario, saveScenario } from "../../../core/model/scenario-io.ts";
import type { Scenario } from "../../../core/model/scenario-schema.ts";
import { loadTheme } from "../../../core/view/helpers/theme-schema.ts";
import { boardOpsArb, freeBoardArb, solidBoardArb, solidNodeArb, zonesArb } from "./arbitraries.ts";
import { checkImageFile } from "./commands.ts";
import { BUNDLED } from "./bundled.ts";
import { crossReferenceErrors, loadBoardData, type BoardData, type RawBoardData } from "./board-data.ts";
import { routeFootprints, slotPosition } from "./layout.ts";
import { analyzeMood } from "./mood.ts";
import { EFFECT_SAME_MOOD, EFFECT_SUDDEN_BRIGHTENING, NODE_TYPE_BOX, NODE_TYPE_WALL } from "./names.ts";
import { addSolidCommand, countImages, countSolids, isSolidType, MAX_SOLIDS } from "./solids.ts";
import { SAMPLE_RECIPES, samplePixels } from "./sample-images.ts";
import { checkMood, type MoodReport } from "./shift-check.ts";

function loaded(): BoardData {
  const r = loadBoardData(BUNDLED);
  if (!r.ok) throw new Error("bundle must load");
  return r.data;
}

function copy<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

describe("loadBoardData", () => {
  it("loads the bundled files and the cross references hold (01.3, 14.5)", () => {
    const r = loadBoardData(BUNDLED);
    expect(r.ok).toBe(true);
    expect(crossReferenceErrors(loaded())).toEqual([]);
  });

  it("names the broken file for each of the four files and does not throw (01.4)", () => {
    const cases: [string, RawBoardData][] = [
      ["scenario", { ...BUNDLED, scenarioText: "{ not json" }],
      ["rules", { ...BUNDLED, rules: { nope: true } }],
      ["settings", { ...BUNDLED, settings: { shiftThreshold: -1 } }],
      ["theme", { ...BUNDLED, theme: 42 }],
    ];
    for (const [file, raw] of cases) {
      const r = loadBoardData(raw);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.errors.length).toBeGreaterThan(0);
        expect(r.errors.some((e) => e.file === file)).toBe(true);
      }
    }
  });
});

describe("crossReferenceErrors", () => {
  it("names a missing recipe", () => {
    const data = copy(loaded());
    const node = data.scenario.nodes[0];
    if (node === undefined) throw new Error("no node");
    node.front.image = "sample:unknown-recipe";
    expect(crossReferenceErrors(data).some((e) => e.path.endsWith("front.image"))).toBe(true);
  });

  it("names a missing attribute", () => {
    const data = copy(loaded());
    const node = data.scenario.nodes[0];
    if (node === undefined) throw new Error("no node");
    delete node.attributes["temperature"];
    expect(crossReferenceErrors(data).some((e) => e.path.endsWith("attributes.temperature"))).toBe(true);
  });

  it("names an Effect_Kind without a fog style", () => {
    const data = copy(loaded());
    delete data.theme.effects["same-mood-fog"];
    expect(crossReferenceErrors(data).some((e) => e.message.includes("same-mood-fog"))).toBe(true);
  });

  it("still names a Node that is neither an image nor a solid", () => {
    const data = copy(loaded());
    const node = data.scenario.nodes[0];
    if (node === undefined) throw new Error("no node");
    node.type = "text";
    expect(crossReferenceErrors(data).some((e) => e.path === "nodes.0.type")).toBe(true);
  });

  it("a Board with a box and a wall passes the cross-reference check (R-APP2-20.3)", () => {
    const data = copy(loaded());
    const zone = data.scenario.zones.find((z) => z.order === 1);
    if (zone === undefined) throw new Error("no zone");
    const footprints = routeFootprints(data.scenario.zones);
    let s: Scenario = data.scenario;
    for (const kind of [NODE_TYPE_BOX, NODE_TYPE_WALL]) {
      const added = addSolidCommand(s, kind, zone.id, footprints);
      if (!added.ok) throw new Error("solid not added");
      const applied = applyCommand(s, added.command);
      if (!applied.ok) throw new Error("solid command rejected");
      s = applied.scenario;
    }
    expect(s.nodes.filter((n) => isSolidType(n.type))).toHaveLength(2);
    expect(crossReferenceErrors({ ...data, scenario: s })).toEqual([]);
  });

  it("the Demo_Board holds no Solid_Node (R-APP2-17.4)", () => {
    expect(loaded().scenario.nodes.some((n) => isSolidType(n.type))).toBe(false);
  });
});

type DemoNode = {
  zone: string;
  position: { x: number; y: number; z: number };
  front: { image: string; text: { en?: string; ja?: string } };
  attributes: { brightness: number; temperature: number };
};
type DemoFile = {
  title: { en: string; ja: string };
  zones: { id: string; order: number; elevation: number; label: { en?: string; ja?: string } }[];
  nodes: DemoNode[];
};

// Design "Demo_Board" target table: zone -> [brightness, temperature].
const TARGETS: Record<string, readonly [number, number]> = {
  entrance: [0.35, 0.0],
  corridor: [0.22, -0.12],
  classroom: [0.21, -0.13],
  "music-room": [0.2, -0.12],
  "rest-corner": [0.55, 0.22],
  basement: [0.08, -0.18],
  exit: [0.6, 0.1],
};

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

function demoReport(marks: string[]): MoodReport {
  const data = loaded();
  const r = checkMood(data.scenario, data.settings, marks, data.rules);
  if (!r.ok) throw new Error("demo board must check");
  return r.value;
}

describe("Demo_Board example tests (R-APP2-13)", () => {
  const file = JSON.parse(BUNDLED.scenarioText) as DemoFile;

  it("has the title, zones, and images of the plan (13.1, 13.2, 2.3)", () => {
    expect(file.title.en).toBe("School festival haunted house plan");
    expect(file.zones.length).toBeGreaterThanOrEqual(5);
    expect(file.nodes.length).toBeGreaterThanOrEqual(8);
    for (const z of file.zones) {
      expect(file.nodes.some((n) => n.zone === z.id)).toBe(true);
      expect(z.label.en?.length ?? 0).toBeGreaterThan(0);
      expect(z.label.ja?.length ?? 0).toBeGreaterThan(0);
    }
    for (const n of file.nodes) {
      expect(n.front.text.en?.length ?? 0).toBeGreaterThan(0);
      expect(n.front.text.ja?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it("places the first nodes of each Zone in slots 0 and 1 (3.3, 4.7)", () => {
    const footprints = routeFootprints(file.zones as never);
    for (const zone of file.zones) {
      const fp = footprints.find((f) => f.id === zone.id);
      if (fp === undefined) throw new Error("footprint");
      const inZone = file.nodes.filter((n) => n.zone === zone.id);
      inZone.slice(0, 2).forEach((n, i) => {
        expect(n.position).toStrictEqual(slotPosition(fp, zone.elevation, i));
      });
    }
  });

  it("brightness rises midway and is lowest just before the Exit (13.3)", () => {
    const curve = demoReport([]).curve;
    const b = curve.attributes.find((a) => a.attribute === "brightness")?.series ?? [];
    const v = (id: string): number => b.find((s) => s.zone === id)?.value ?? Number.NaN;
    expect(v("rest-corner")).toBeGreaterThan(v("music-room"));
    const min = Math.min(...b.map((s) => s.value));
    expect(v("basement")).toBe(min);
    expect(b[b.length - 2]?.zone).toBe("basement");
  });

  it("Zone means are within 0.01 of the target table (13.3)", () => {
    for (const [zone, [tb, tt]] of Object.entries(TARGETS)) {
      const inZone = file.nodes.filter((n) => n.zone === zone);
      expect(inZone.length).toBeGreaterThan(0);
      expect(Math.abs(mean(inZone.map((n) => n.attributes.brightness)) - tb)).toBeLessThanOrEqual(0.01);
      expect(Math.abs(mean(inZone.map((n) => n.attributes.temperature)) - tt)).toBeLessThanOrEqual(0.01);
    }
  });

  it("flags exactly the five Zones and requests the five effects (13.4, 9.5)", () => {
    const report = demoReport([]);
    const got = report.flags.map((f) => `${f.zone}:${f.reason.kind}`).sort();
    expect(got).toEqual(
      [
        "corridor:same-mood-too-long",
        "classroom:same-mood-too-long",
        "music-room:same-mood-too-long",
        "rest-corner:sudden-brightening",
        "exit:sudden-brightening",
      ].sort(),
    );
    const effects = report.effects.map((e) => `${e.effect}:${e.target.kind}:${e.target.id}`).sort();
    expect(effects).toEqual(
      [
        "same-mood-fog:zone:corridor",
        "same-mood-fog:zone:classroom",
        "same-mood-fog:zone:music-room",
        "sudden-brightening-fog:zone:rest-corner",
        "sudden-brightening-fog:zone:exit",
      ].sort(),
    );
    expect(report.effects).toHaveLength(5);
  });

  it("stored attributes equal the analyzer output of the recipes (13.5, 16.4)", () => {
    for (const n of file.nodes) {
      const ref = n.front.image.replace(/^sample:/, "");
      const recipe = SAMPLE_RECIPES.find((r) => r.id === ref);
      if (recipe === undefined) throw new Error(`recipe ${ref}`);
      const m = analyzeMood(samplePixels(recipe));
      if (!m.ok) throw new Error("analysis");
      expect(Math.abs(n.attributes.brightness - m.value.brightness)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(n.attributes.temperature - m.value.temperature)).toBeLessThanOrEqual(1e-9);
    }
  });

  it("the Scenario_File is at most 16,384 bytes (13.8)", () => {
    expect(new TextEncoder().encode(BUNDLED.scenarioText).length).toBeLessThanOrEqual(16384);
  });

  it("the Theme loads and both Effect_Kinds have a fog style (9.5)", () => {
    expect(loadTheme(BUNDLED.theme).ok).toBe(true);
    const theme = loaded().theme;
    expect(theme.effects[EFFECT_SUDDEN_BRIGHTENING]?.style).toBe("fog");
    expect(theme.effects[EFFECT_SAME_MOOD]?.style).toBe("fog");
  });

  it("marking rest-corner removes its flag (10.2, 10.4)", () => {
    const report = demoReport(["rest-corner"]);
    expect(report.flags.some((f) => f.zone === "rest-corner")).toBe(false);
    expect(report.flags.some((f) => f.zone === "exit")).toBe(true);
    expect(report.effects.some((e) => e.target.id === "rest-corner")).toBe(false);
  });
});

function expectRoundTrip(board: Scenario): void {
  const saved = saveScenario(board);
  expect(saved.ok).toBe(true);
  if (!saved.ok) return;
  const again = loadScenario(saved.text);
  expect(again.ok).toBe(true);
  if (!again.ok) return;
  expect(again.scenario).toStrictEqual(board);
  // the saver takes the Scenario only, so Board_Settings and marks cannot change the text
  expect(saveScenario.length).toBe(1);
  const second = saveScenario(again.scenario);
  expect(second.ok && second.text).toBe(saved.text);

  const zoneIds = board.zones.map((z) => z.id);
  const nodeIds = board.nodes.map((n) => n.id);
  expect(new Set(zoneIds).size).toBe(zoneIds.length);
  expect(new Set(nodeIds).size).toBe(nodeIds.length);
  for (const n of board.nodes) {
    if (n.type === "image") expect(zoneIds).toContain(n.zone);
  }
  expect(board.edges).toHaveLength(0);
  expect(board.zones.length).toBeGreaterThanOrEqual(2);
  expect(new Set(board.zones.map((z) => z.order)).size).toBe(board.zones.length);
}

describe("P-APP2-9 save then load leaves the board unchanged", () => {
  it("round trips the Demo_Board", () => {
    expectRoundTrip(loaded().scenario);
  });

  // Feature: app-moodwalk, Property 9: Save then load leaves the board unchanged
  // **Validates: Requirements 2.1, 2.2, 2.3, 3.1, 13.7**
  it("P-APP2-9 holds for every board the App can produce", () => {
    fc.assert(
      fc.property(boardOpsArb, (board) => {
        expectRoundTrip(board);
      }),
      { numRuns: 200 },
    );
  });
});

describe("P-APP2-13 free-space board data (solid half)", () => {
  const IMAGE_FILE = { name: "photo.png", type: "image/png", size: 1024 };

  it("the Demo_Board holds no area, no Solid_Node, and no Edge (R-APP2-17.4)", () => {
    const raw = JSON.parse(BUNDLED.scenarioText) as { zones: object[]; nodes: { type: string }[]; edges: unknown[] };
    expect(raw.zones.every((z) => !Object.hasOwn(z, "area"))).toBe(true);
    expect(raw.nodes.some((n) => isSolidType(n.type))).toBe(false);
    expect(raw.edges).toEqual([]);
  });

  // Feature: app-moodwalk, Property 13: Free-space board saves and loads unchanged, and the data rules hold
  // **Validates: Requirements 17.2, 17.4, 17.5, 20.2, 20.3, 20.6**
  it("P-APP2-13 saves and loads a board with Solid_Nodes unchanged, and the data rules hold", () => {
    fc.assert(
      fc.property(solidBoardArb, (board) => {
        const saved = saveScenario(board);
        expect(saved.ok).toBe(true);
        if (!saved.ok) return;
        const again = loadScenario(saved.text);
        expect(again.ok).toBe(true);
        if (!again.ok) return;
        expect(jsonEqual(again.scenario, board)).toBe(true);

        const zoneIds = new Set(board.zones.map((z) => z.id));
        const solids = board.nodes.filter((n) => isSolidType(n.type));
        for (const node of solids) {
          expect(node.zone !== undefined && zoneIds.has(node.zone)).toBe(true);
          expect(node.attributes).toStrictEqual({});
          expect(node.metadata).toStrictEqual({});
          expect(node.front.text?.en).toBeTruthy();
          expect(node.front.image).toBeUndefined();
        }
        expect(board.edges).toHaveLength(0);

        const images = board.nodes.filter((n) => n.type === "image").length;
        expect(countImages(board)).toBe(images);
        expect(countSolids(board)).toBe(solids.length);
        expect(checkImageFile(IMAGE_FILE, countImages(board))).toEqual(
          images < 50 ? { ok: true } : { ok: false, reason: "limit" },
        );
      }),
      { numRuns: 100 },
    );

    // 50 Image_Nodes and 50 Solid_Nodes are valid; one more image or one more solid is refused.
    const base = loaded();
    const fullBoardArb = zonesArb.chain((zones) =>
      fc
        .array(solidNodeArb(zones.map((z) => z.id)), { minLength: 50, maxLength: 50 })
        .map((solids) => ({ zones, solids })),
    );
    fc.assert(
      fc.property(fullBoardArb, ({ zones, solids }) => {
        const first = zones[0];
        if (first === undefined) throw new Error("zonesArb gives at least two Zones");
        const images: Scenario["nodes"] = Array.from({ length: 50 }, (_, i) => ({
          id: `image-${i + 1}`,
          type: "image",
          position: { x: 0, y: 1.3, z: 0 },
          rotation: { x: 0, y: Math.PI, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          front: { image: "sample:lanterns", text: { en: `Image ${i + 1}` } },
          zone: first.id,
          metadata: {},
          attributes: { brightness: 0.5, temperature: 0 },
        }));
        const board: Scenario = {
          schemaVersion: 1,
          id: "fifty-and-fifty",
          title: { en: "Fifty images and fifty solids" },
          nodes: [...images, ...solids.map((n, i) => ({ ...n, id: `solid-${i + 1}` }))],
          edges: [],
          zones,
        };
        expect(countImages(board)).toBe(50);
        expect(countSolids(board)).toBe(MAX_SOLIDS);
        expect(crossReferenceErrors({ ...base, scenario: board })).toEqual([]);
        expect(saveScenario(board).ok).toBe(true);
        expect(checkImageFile(IMAGE_FILE, countImages(board))).toEqual({ ok: false, reason: "limit" });
        expect(addSolidCommand(board, NODE_TYPE_BOX, first.id, routeFootprints(zones))).toEqual({
          ok: false,
          reason: "limit",
        });
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: app-moodwalk amendment 2026-11-27, Property 13: P-APP2-13 free-space board saves and loads unchanged (area half)
describe("P-APP2-13 free-space board data (area half)", () => {
  it("P-APP2-13 saves and loads a board with Zone_Areas unchanged, and the data rules hold", () => {
    fc.assert(
      fc.property(freeBoardArb, (board) => {
        const saved = saveScenario(board);
        expect(saved.ok).toBe(true);
        if (!saved.ok) return;
        const again = loadScenario(saved.text);
        expect(again.ok).toBe(true);
        if (!again.ok) return;
        expect(jsonEqual(again.scenario, board)).toBe(true);
        // A Zone without an area is written exactly as before the amendment: no `area` key.
        const written = JSON.parse(saved.text) as { zones: { id: string; area?: unknown }[] };
        for (const zone of board.zones) {
          const out = written.zones.find((z) => z.id === zone.id);
          expect(out !== undefined && Object.hasOwn(out, "area")).toBe(zone.area !== undefined);
          if (zone.area !== undefined) {
            expect(zone.area.width).toBeGreaterThan(0);
            expect(zone.area.depth).toBeGreaterThan(0);
          }
        }
        expect(crossReferenceErrors({ ...loaded(), scenario: board })).toStrictEqual([]);
        expect(board.edges).toHaveLength(0);
      }),
      { numRuns: 100 },
    );
  });
});