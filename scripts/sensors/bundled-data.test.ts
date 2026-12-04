import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadScenario, saveScenario } from "../../core/model/scenario-io.ts";
import { effectiveFootprints } from "../../core/view/helpers/effective-footprints.ts";
import { loadViewSettings } from "../../core/view/helpers/settings-schema.ts";
import { loadTheme } from "../../core/view/helpers/theme-schema.ts";
import { loadBoardData } from "../../apps/moodwalk/model/board-data.ts";
import { BUNDLED } from "../../apps/moodwalk/model/bundled.ts";
import demoGolden from "../../apps/moodwalk/model/demo-view-settings.golden.json" with { type: "json" };
import { appFootprints, buildViewSettings, routeFootprints } from "../../apps/moodwalk/model/layout.ts";
import { checkScenarioText } from "./schema.ts";

// Real-data checks for the Scenario_Files bundled under apps/. They live under scripts/
// because core/ tests must not read apps/ (R-GRAPH-15.3, Q49).

const root = join(import.meta.dirname, "..", "..");
const appsDir = join(root, "apps");
const goldenDir = join(import.meta.dirname, "golden");

const GHOST_MANSION_FILE = "ghost-mansion/scenarios/preset-mansion.json";
const MOODWALK_FILE = "moodwalk/scenarios/school-festival-haunted-house.json";

/** Every apps/<app>/scenarios/*.json, found with readdirSync (the same walk as schema.cli.ts). Paths are relative to apps/. */
function listBundledScenarioFiles(): string[] {
  const out: string[] = [];
  for (const app of readdirSync(appsDir, { withFileTypes: true })) {
    if (!app.isDirectory()) continue;
    const dir = join(appsDir, app.name, "scenarios");
    if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".json")) out.push(`${app.name}/scenarios/${entry.name}`);
    }
  }
  return out.sort();
}

function readBundled(relPath: string): string {
  return readFileSync(join(appsDir, relPath), "utf8");
}

/** Reads a golden file and normalizes CRLF to LF, because core.autocrlf can convert it on checkout. */
function readGolden(name: string): string {
  return readFileSync(join(goldenDir, name), "utf8").replace(/\r\n/g, "\n");
}

describe("bundled data: Scenario_Files", () => {
  const files = listBundledScenarioFiles();

  it("finds the Scenario_File of each App (R-GRAPH-15.3)", () => {
    expect(files).toContain(GHOST_MANSION_FILE);
    expect(files).toContain(MOODWALK_FILE);
  });

  for (const relPath of files) {
    it(`${relPath} passes the Schema_Sensor check (R-GRAPH-15.3)`, () => {
      expect(checkScenarioText(readBundled(relPath))).toEqual({ ok: true });
    });

    it(`${relPath} loads to a Scenario in which no Zone has an area key (R-GRAPH-15.1, R-GRAPH-15.3)`, () => {
      const result = loadScenario(readBundled(relPath));
      if (!result.ok) throw new Error(`${relPath} does not load: ${JSON.stringify(result.errors)}`);
      for (const zone of result.scenario.zones) {
        expect(Object.hasOwn(zone, "area"), `zone "${zone.id}" in ${relPath}`).toBe(false);
      }
    });
  }

  it("saved text of the Ghost Mansion Scenario_File equals the golden file (R-GRAPH-15.1)", () => {
    const loaded = loadScenario(readBundled(GHOST_MANSION_FILE));
    if (!loaded.ok) throw new Error(`${GHOST_MANSION_FILE} does not load`);
    const saved = saveScenario(loaded.scenario);
    if (!saved.ok) throw new Error(`${GHOST_MANSION_FILE} does not save`);
    expect(saved.text).toBe(readGolden("ghost-mansion-scenario.golden.json"));
  });

  it("saved text of the Moodwalk Demo_Board Scenario_File equals the golden file (R-GRAPH-15.1)", () => {
    const loaded = loadScenario(readBundled(MOODWALK_FILE));
    if (!loaded.ok) throw new Error(`${MOODWALK_FILE} does not load`);
    const saved = saveScenario(loaded.scenario);
    if (!saved.ok) throw new Error(`${MOODWALK_FILE} does not save`);
    expect(saved.text).toBe(readGolden("moodwalk-scenario.golden.json"));
  });
});

// Step 0 of the free-space amendment (core-view task 17.1). These checks record the behaviour
// before any change: the Ghost Mansion View_Settings and Theme have no zoneEditing and no shape.
describe("bundled data: Ghost Mansion view data", () => {
  const SETTINGS_FILE = "ghost-mansion/view-settings.json";
  const THEME_FILE = "ghost-mansion/theme/theme.json";

  function loadedSettings() {
    const result = loadViewSettings(JSON.parse(readBundled(SETTINGS_FILE)));
    if (!result.ok) throw new Error(`${SETTINGS_FILE} does not load: ${JSON.stringify(result.errors)}`);
    return result.settings;
  }

  function loadedTheme() {
    const result = loadTheme(JSON.parse(readBundled(THEME_FILE)));
    if (!result.ok) throw new Error(`${THEME_FILE} does not load: ${JSON.stringify(result.errors)}`);
    return result.theme;
  }

  it("the Ghost Mansion View_Settings and Theme load (R-VIEW-32.1, R-VIEW-25.3)", () => {
    expect(() => loadedSettings()).not.toThrow();
    expect(() => loadedTheme()).not.toThrow();
  });

  it("the loaded View_Settings has no zoneEditing key (R-VIEW-32.1, R-VIEW-25.3)", () => {
    expect(Object.hasOwn(loadedSettings(), "zoneEditing")).toBe(false);
  });

  it("no loaded Node_Style and no defaultNode has a shape key except the robot (R-VIEW-32.1, R-VIEW-25.3, R-APP1-34)", () => {
    const theme = loadedTheme();
    expect(Object.hasOwn(theme.defaultNode, "shape")).toBe(false);
    for (const [nodeType, style] of Object.entries(theme.nodes)) {
      if (nodeType === "robot") continue;
      expect(Object.hasOwn(style, "shape"), `node style "${nodeType}"`).toBe(false);
    }
  });

  it("the robot Node_Style is solid (R-APP1-34)", () => {
    expect(loadedTheme().nodes.robot?.shape).toBe("solid");
  });

  it("effectiveFootprints of the Ghost Mansion Scenario equals its settings footprints, in Zone order (R-VIEW-24.3, R-VIEW-32.1)", () => {
    const loaded = loadScenario(readBundled("ghost-mansion/scenarios/preset-mansion.json"));
    if (!loaded.ok) throw new Error(`the Ghost Mansion Scenario does not load: ${JSON.stringify(loaded.errors)}`);
    const settings = loadedSettings();
    const inZoneOrder = [...loaded.scenario.zones].sort((a, b) => a.order - b.order);
    const expected = inZoneOrder.flatMap((zone) => settings.zoneFootprints.filter((fp) => fp.id === zone.id));
    expect(effectiveFootprints(loaded.scenario, settings)).toStrictEqual(expected);
  });

  it("the loaded View_Settings toStrictEqual the golden file (R-VIEW-32.1)", () => {
    expect(loadedSettings()).toStrictEqual(JSON.parse(readGolden("ghost-mansion-view-settings.golden.json")));
  });

  it("the loaded Theme toStrictEqual the golden file (R-VIEW-32.1)", () => {
    expect(loadedTheme()).toStrictEqual(JSON.parse(readGolden("ghost-mansion-theme.golden.json")));
  });
});

// Step 0 of the Moodwalk free-space amendment (app-moodwalk task 15.2). Records the Demo_Board
// before any free-space change: no area, no solid Node, and the golden layout and View_Settings.
describe("bundled data: Moodwalk Demo_Board", () => {
  const SOLID_STYLE_TYPES = new Set(["solid-box", "solid-wall"]);

  function loadedDemo() {
    const loaded = loadBoardData(BUNDLED);
    if (!loaded.ok) throw new Error(`the Moodwalk Demo_Board does not load: ${JSON.stringify(loaded.errors)}`);
    return loaded.data;
  }

  it("the Demo_Board has no Zone with area and no solid Node (R-APP2-17.4, R-APP2-21.7)", () => {
    const { scenario } = loadedDemo();
    for (const zone of scenario.zones) {
      expect(Object.hasOwn(zone, "area"), `zone "${zone.id}"`).toBe(false);
    }
    for (const node of scenario.nodes) {
      expect(node.type.startsWith("solid-"), `node "${node.id}"`).toBe(false);
    }
  });

  it("routeFootprints and buildViewSettings(zones, overview) toStrictEqual the golden file (R-APP2-17.4)", () => {
    const { scenario } = loadedDemo();
    expect(routeFootprints(scenario.zones)).toStrictEqual(demoGolden.routeFootprints);
    expect(buildViewSettings(scenario.zones, "overview")).toStrictEqual(demoGolden.buildViewSettingsOverview);
  });

  it("appFootprints of the Demo_Board equals its routeFootprints, and zoneEditing adds only that key (R-APP2-17.4, R-APP2-21.7)", () => {
    const { scenario } = loadedDemo();
    expect(appFootprints(scenario)).toStrictEqual(routeFootprints(scenario.zones));
    expect(buildViewSettings(scenario.zones, "overview", { zoneEditing: true })).toStrictEqual({
      ...demoGolden.buildViewSettingsOverview,
      zoneEditing: true,
    });
  });

  it("the solid entries have shape solid, and the image entry has no shape (R-APP2-17.3)", () => {
    const { theme } = loadedDemo();
    expect(theme.nodes["solid-box"]?.shape).toBe("solid");
    expect(theme.nodes["solid-wall"]?.shape).toBe("solid");
    expect(theme.nodes.image?.shape).toBeUndefined();
  });

  it("no Node_Style of the Moodwalk Theme has a shape key except the solid entries (R-APP2-17.3)", () => {
    const { theme } = loadedDemo();
    expect(Object.hasOwn(theme.defaultNode, "shape")).toBe(false);
    for (const [nodeType, style] of Object.entries(theme.nodes)) {
      if (SOLID_STYLE_TYPES.has(nodeType)) continue;
      expect(Object.hasOwn(style, "shape"), `node style "${nodeType}"`).toBe(false);
    }
  });
});
